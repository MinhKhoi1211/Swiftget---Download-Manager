use futures_util::StreamExt;
use reqwest::header::{ACCEPT_RANGES, CONTENT_LENGTH, RANGE};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;
use tauri::{AppHandle, Emitter};
use tokio::fs::OpenOptions;
use tokio::io::{AsyncSeekExt, AsyncWriteExt, BufWriter};

use crate::security;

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
    let probe_client = reqwest::Client::builder()
        .tcp_nodelay(true)
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    let head = probe_client.head(&url).send().await.map_err(|e| e.to_string())?;
    let total_bytes = head
        .headers()
        .get(CONTENT_LENGTH)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);

    let supports_ranges = head
        .headers()
        .get(ACCEPT_RANGES)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.eq_ignore_ascii_case("bytes"))
        .unwrap_or(false);

    let file_name = url
        .split('/')
        .last()
        .and_then(|s| s.split('?').next())
        .filter(|s| !s.is_empty())
        .unwrap_or("download.bin")
        .to_string();

    let downloads_dir = target_dir
        .map(PathBuf::from)
        .filter(|p| p.exists())
        .unwrap_or_else(|| dirs::download_dir().unwrap_or_else(|| PathBuf::from(".")));

    if let Some(avail) = security::free_disk_bytes(&downloads_dir) {
        let min_needed = total_bytes.max(100 * 1024 * 1024);
        if avail < min_needed {
            let _ = app.emit(
                "low-disk-space",
                LowDiskSpaceEvent {
                    id,
                    url,
                    file_name,
                    current_folder: downloads_dir.to_string_lossy().to_string(),
                    needed_bytes: min_needed,
                    available_bytes: avail,
                    segments,
                },
            );
            return Err("Insufficient disk space on target drive".into());
        }
    }

    let part_path = downloads_dir.join(format!("{file_name}.part"));
    let final_path = downloads_dir.join(&file_name);

    let file = OpenOptions::new()
        .create(true)
        .write(true)
        .read(true)
        .open(&part_path)
        .await
        .map_err(|e| e.to_string())?;

    if total_bytes > 0 {
        file.set_len(total_bytes).await.map_err(|e| e.to_string())?;
    }
    drop(file);

    // Only split into multiple segments when server supports Range and file is >= 1 MB
    let seg_count = if supports_ranges && total_bytes >= 1024 * 1024 {
        segments.clamp(1, 16)
    } else {
        1
    };
    let chunk_size = if total_bytes > 0 {
        total_bytes / seg_count as u64
    } else {
        0
    };

    let shared_downloaded = Arc::new(AtomicU64::new(0));
    let started_at = Instant::now();
    let mut handles = Vec::with_capacity(seg_count);

    for seg_id in 0..seg_count {
        let start = seg_id as u64 * chunk_size;
        let end = if seg_id == seg_count - 1 {
            total_bytes.saturating_sub(1)
        } else {
            (seg_id as u64 + 1) * chunk_size - 1
        };

        let url = url.clone();
        let part_path = part_path.clone();
        let app = app.clone();
        let id = id.clone();
        let shared_downloaded = shared_downloaded.clone();

        handles.push(tokio::spawn(async move {
            // Dedicated client per segment so each gets its own TCP connection
            let seg_client = reqwest::Client::builder()
                .tcp_nodelay(true)
                .build()
                .unwrap_or_else(|_| reqwest::Client::new());

            let mut req = seg_client.get(&url);
            if seg_count > 1 && total_bytes > 0 {
                req = req.header(RANGE, format!("bytes={start}-{end}"));
            }
            let resp = req.send().await.map_err(|e| e.to_string())?;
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
                let bytes = chunk.map_err(|e| e.to_string())?;
                writer.write_all(&bytes).await.map_err(|e| e.to_string())?;
                let len = bytes.len() as u64;
                seg_written += len;

                let total_now = shared_downloaded.fetch_add(len, Ordering::Relaxed) + len;
                if last_emit.elapsed().as_millis() >= 120 {
                    last_emit = Instant::now();
                    let elapsed_secs = started_at.elapsed().as_secs_f64().max(0.05);
                    let speed = (total_now as f64 / elapsed_secs) as u64;
                    let seg_pct = if total_bytes > 0 {
                        ((seg_written * 100) / seg_total.max(1)).min(100) as u8
                    } else {
                        50
                    };
                    let _ = app.emit(
                        "download-progress",
                        DownloadProgressEvent {
                            id: id.clone(),
                            downloaded_bytes: total_now,
                            total_bytes,
                            speed_bytes_per_sec: speed,
                            segment_id: seg_id,
                            segment_progress: seg_pct,
                        },
                    );
                }
            }

            writer.flush().await.map_err(|e| e.to_string())?;
            let total_now = shared_downloaded.load(Ordering::Relaxed);
            let elapsed_secs = started_at.elapsed().as_secs_f64().max(0.05);
            let speed = (total_now as f64 / elapsed_secs) as u64;
            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    id,
                    downloaded_bytes: total_now,
                    total_bytes,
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

    tokio::fs::rename(&part_path, &final_path)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}
