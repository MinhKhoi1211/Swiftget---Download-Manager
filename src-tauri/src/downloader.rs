use futures_util::StreamExt;
use reqwest::header::RANGE;
use reqwest::StatusCode;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Instant;
use tauri::{AppHandle, Emitter};
use tokio::fs::OpenOptions;
use tokio::io::{AsyncSeekExt, AsyncWriteExt, BufWriter};

use crate::security;

const CANCELLED_SENTINEL: &str = "__SWIFTGET_CANCELLED__";
const FALLBACK_SINGLE_SENTINEL: &str = "__SWIFTGET_FALLBACK_SINGLE__";

static CANCEL_FLAGS: OnceLock<Mutex<HashMap<String, Arc<AtomicBool>>>> = OnceLock::new();

fn cancel_map() -> &'static Mutex<HashMap<String, Arc<AtomicBool>>> {
    CANCEL_FLAGS.get_or_init(|| Mutex::new(HashMap::new()))
}

struct CancelGuard {
    id: String,
}

impl Drop for CancelGuard {
    fn drop(&mut self) {
        if let Ok(mut map) = cancel_map().lock() {
            map.remove(&self.id);
        }
    }
}

pub fn cancel_download(id: &str) -> bool {
    if let Ok(map) = cancel_map().lock() {
        if let Some(flag) = map.get(id) {
            flag.store(true, Ordering::Relaxed);
            return true;
        }
    }
    false
}

pub fn register_cancel_flag(id: &str) -> Arc<AtomicBool> {
    let flag = Arc::new(AtomicBool::new(false));
    if let Ok(mut map) = cancel_map().lock() {
        map.insert(id.to_string(), flag.clone());
    }
    flag
}

pub fn is_cancelled(id: &str) -> bool {
    cancel_map()
        .lock()
        .ok()
        .and_then(|map| map.get(id).map(|f| f.load(Ordering::Relaxed)))
        .unwrap_or(false)
}

#[derive(Clone, Serialize)]
pub struct DownloadProgressEvent {
    pub id: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub speed_bytes_per_sec: u64,
    pub segment_id: usize,
    pub segment_progress: u8,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadCompleteEvent {
    pub id: String,
    pub file_path: String,
    pub total_bytes: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadErrorEvent {
    pub id: String,
    pub error: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LowDiskSpaceEvent {
    pub id: String,
    pub url: String,
    pub file_name: String,
    pub current_folder: String,
    pub needed_bytes: u64,
    pub available_bytes: u64,
    pub segments: usize,
}

pub async fn spawn_segmented_download(
    app: AppHandle,
    id: String,
    url: String,
    segments: usize,
    target_dir: Option<String>,
) -> Result<(), String> {
    let cancel_flag = Arc::new(AtomicBool::new(false));
    if let Ok(mut map) = cancel_map().lock() {
        map.insert(id.clone(), cancel_flag.clone());
    }
    let _guard = CancelGuard { id: id.clone() };

    match run_segmented_download(&app, &id, &url, segments, target_dir, &cancel_flag).await {
        Ok((final_path, final_bytes)) => {
            let _ = app.emit(
                "download-complete",
                DownloadCompleteEvent {
                    id,
                    file_path: final_path.to_string_lossy().to_string(),
                    total_bytes: final_bytes,
                },
            );
            Ok(())
        }
        Err(err) if err == CANCELLED_SENTINEL => Ok(()),
        Err(err) => {
            let _ = app.emit(
                "download-error",
                DownloadErrorEvent {
                    id,
                    error: err.clone(),
                },
            );
            Err(err)
        }
    }
}

async fn run_segmented_download(
    app: &AppHandle,
    id: &str,
    url: &str,
    segments: usize,
    target_dir: Option<String>,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<(PathBuf, u64), String> {
    let probe_client = security::build_http_client(None);
    let probe = security::probe_http_target(&probe_client, url).await?;

    let final_url = probe.final_url;
    let total_bytes = probe.total_bytes;
    let file_name = probe
        .file_name
        .unwrap_or_else(|| security::filename_from_url(&final_url));

    let downloads_dir = target_dir
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| dirs::download_dir().unwrap_or_else(|| PathBuf::from(".")));

    std::fs::create_dir_all(&downloads_dir)
        .map_err(|e| format!("Failed to create download folder: {e}"))?;

    if total_bytes > 0 {
        if let Some(avail) = security::free_disk_bytes(&downloads_dir) {
            if avail < total_bytes {
                let _ = app.emit(
                    "low-disk-space",
                    LowDiskSpaceEvent {
                        id: id.to_string(),
                        url: final_url,
                        file_name,
                        current_folder: downloads_dir.to_string_lossy().to_string(),
                        needed_bytes: total_bytes,
                        available_bytes: avail,
                        segments,
                    },
                );
                return Err("Insufficient disk space on target drive".into());
            }
        }
    }

    let part_path = downloads_dir.join(format!("{file_name}.part"));
    let final_path = downloads_dir.join(&file_name);

    let seg_count = if probe.supports_ranges && total_bytes >= 1024 * 1024 {
        segments.clamp(1, 16)
    } else {
        1
    };

    let downloaded_bytes = match execute_transfer(
        app,
        id,
        &final_url,
        &part_path,
        total_bytes,
        seg_count,
        cancel_flag,
    )
    .await
    {
        Ok(bytes) => bytes,
        Err(err) if err == FALLBACK_SINGLE_SENTINEL && seg_count > 1 => {
            execute_transfer(
                app,
                id,
                &final_url,
                &part_path,
                total_bytes,
                1,
                cancel_flag,
            )
            .await?
        }
        Err(err) => return Err(err),
    };

    tokio::fs::rename(&part_path, &final_path)
        .await
        .map_err(|e| e.to_string())?;

    Ok((final_path, downloaded_bytes))
}

async fn execute_transfer(
    app: &AppHandle,
    id: &str,
    url: &str,
    part_path: &Path,
    initial_total_bytes: u64,
    seg_count: usize,
    cancel_flag: &Arc<AtomicBool>,
) -> Result<u64, String> {
    let file = OpenOptions::new()
        .create(true)
        .write(true)
        .read(true)
        .truncate(true)
        .open(part_path)
        .await
        .map_err(|e| e.to_string())?;

    if initial_total_bytes > 0 {
        file.set_len(initial_total_bytes)
            .await
            .map_err(|e| e.to_string())?;
    }
    drop(file);

    let chunk_size = if initial_total_bytes > 0 {
        initial_total_bytes / seg_count as u64
    } else {
        0
    };

    let shared_downloaded = Arc::new(AtomicU64::new(0));
    let known_total = Arc::new(AtomicU64::new(initial_total_bytes));
    let started_at = Instant::now();
    let mut handles = Vec::with_capacity(seg_count);

    for seg_id in 0..seg_count {
        let start = seg_id as u64 * chunk_size;
        let end = if seg_id == seg_count - 1 {
            initial_total_bytes.saturating_sub(1)
        } else {
            (seg_id as u64 + 1) * chunk_size - 1
        };

        let url = url.to_string();
        let part_path = part_path.to_path_buf();
        let app = app.clone();
        let id = id.to_string();
        let shared_downloaded = shared_downloaded.clone();
        let known_total = known_total.clone();
        let cancel_flag = cancel_flag.clone();

        handles.push(tokio::spawn(async move {
            if cancel_flag.load(Ordering::Relaxed) {
                return Err(CANCELLED_SENTINEL.to_string());
            }

            let seg_client = security::build_http_client(None);
            let mut req = seg_client.get(&url);
            if seg_count > 1 && initial_total_bytes > 0 {
                req = req.header(RANGE, format!("bytes={start}-{end}"));
            }

            let resp = req.send().await.map_err(|e| e.to_string())?;
            let status = resp.status();
            if !status.is_success() {
                return Err(format!(
                    "HTTP {} {}",
                    status.as_u16(),
                    status.canonical_reason().unwrap_or("")
                ));
            }
            if seg_count > 1 && status != StatusCode::PARTIAL_CONTENT {
                return Err(FALLBACK_SINGLE_SENTINEL.to_string());
            }

            if seg_count == 1 && known_total.load(Ordering::Relaxed) == 0 {
                if let Some(len) = resp.content_length() {
                    if len > 0 {
                        known_total.store(len, Ordering::Relaxed);
                    }
                }
            }

            let mut stream = resp.bytes_stream();
            let mut seg_file = OpenOptions::new()
                .write(true)
                .open(&part_path)
                .await
                .map_err(|e| e.to_string())?;
            seg_file
                .seek(std::io::SeekFrom::Start(start))
                .await
                .map_err(|e| e.to_string())?;

            let mut writer = BufWriter::with_capacity(512 * 1024, seg_file);
            let seg_total = end.saturating_sub(start) + 1;
            let mut seg_written = 0u64;
            let mut last_emit = Instant::now();

            while let Some(chunk) = stream.next().await {
                if cancel_flag.load(Ordering::Relaxed) {
                    return Err(CANCELLED_SENTINEL.to_string());
                }

                let bytes = chunk.map_err(|e| e.to_string())?;
                writer.write_all(&bytes).await.map_err(|e| e.to_string())?;
                let len = bytes.len() as u64;
                seg_written += len;

                let total_now = shared_downloaded.fetch_add(len, Ordering::Relaxed) + len;
                if last_emit.elapsed().as_millis() >= 120 {
                    last_emit = Instant::now();
                    let total_bytes_now = known_total.load(Ordering::Relaxed);
                    let elapsed_secs = started_at.elapsed().as_secs_f64().max(0.05);
                    let speed = (total_now as f64 / elapsed_secs) as u64;
                    let seg_pct = if total_bytes_now > 0 {
                        let denom = if seg_count > 1 {
                            seg_total.max(1)
                        } else {
                            total_bytes_now.max(1)
                        };
                        ((seg_written * 100) / denom).min(100) as u8
                    } else {
                        50
                    };
                    let _ = app.emit(
                        "download-progress",
                        DownloadProgressEvent {
                            id: id.clone(),
                            downloaded_bytes: total_now,
                            total_bytes: total_bytes_now,
                            speed_bytes_per_sec: speed,
                            segment_id: seg_id,
                            segment_progress: seg_pct,
                        },
                    );
                }
            }

            writer.flush().await.map_err(|e| e.to_string())?;
            let total_now = shared_downloaded.load(Ordering::Relaxed);
            let total_bytes_now = known_total.load(Ordering::Relaxed).max(total_now);
            let elapsed_secs = started_at.elapsed().as_secs_f64().max(0.05);
            let speed = (total_now as f64 / elapsed_secs) as u64;
            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    id,
                    downloaded_bytes: total_now,
                    total_bytes: total_bytes_now,
                    speed_bytes_per_sec: speed,
                    segment_id: seg_id,
                    segment_progress: 100,
                },
            );

            Ok::<(), String>(())
        }));
    }

    for h in handles {
        h.await.map_err(|e| e.to_string())??;
    }

    Ok(shared_downloaded.load(Ordering::Relaxed))
}
