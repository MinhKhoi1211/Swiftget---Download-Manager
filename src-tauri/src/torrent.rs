use librqbit::{AddTorrent, Session};
use std::path::PathBuf;
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::OnceCell;

use crate::downloader::DownloadProgressEvent;

static TORRENT_SESSION: OnceCell<Arc<Session>> = OnceCell::const_new();

async fn get_session(download_dir: PathBuf) -> Result<Arc<Session>, String> {
    TORRENT_SESSION
        .get_or_try_init(|| async move {
            Session::new(download_dir)
                .await
                .map_err(|e| format!("Failed to start BitTorrent session: {e}"))
        })
        .await
        .cloned()
}

pub async fn spawn_torrent_url(
    app: AppHandle,
    id: String,
    url: String,
    target_dir: Option<String>,
) -> Result<(), String> {
    let dir = target_dir
        .map(PathBuf::from)
        .filter(|p| p.exists())
        .unwrap_or_else(|| dirs::download_dir().unwrap_or_else(|| PathBuf::from(".")));

    let session = get_session(dir).await?;
    let handle = session
        .add_torrent(AddTorrent::from_url(&url), None)
        .await
        .map_err(|e| e.to_string())?
        .into_handle()
        .ok_or_else(|| "Torrent already exists or could not be opened".to_string())?;

    monitor_torrent(app, id, handle).await
}

pub async fn spawn_torrent_bytes(
    app: AppHandle,
    id: String,
    bytes: Vec<u8>,
    target_dir: Option<String>,
) -> Result<(), String> {
    let dir = target_dir
        .map(PathBuf::from)
        .filter(|p| p.exists())
        .unwrap_or_else(|| dirs::download_dir().unwrap_or_else(|| PathBuf::from(".")));

    let session = get_session(dir).await?;
    let handle = session
        .add_torrent(AddTorrent::from_bytes(bytes), None)
        .await
        .map_err(|e| e.to_string())?
        .into_handle()
        .ok_or_else(|| "Torrent already exists or could not be opened".to_string())?;

    monitor_torrent(app, id, handle).await
}

async fn monitor_torrent(
    app: AppHandle,
    id: String,
    handle: Arc<librqbit::ManagedTorrent>,
) -> Result<(), String> {
    loop {
        let stats = handle.stats();
        let total_bytes = stats.total_bytes;
        let downloaded_bytes = stats.progress_bytes;
        let pct = if total_bytes > 0 {
            ((downloaded_bytes * 100) / total_bytes).min(100) as u8
        } else {
            0
        };

        for seg_id in 0..8 {
            let _ = app.emit(
                "download-progress",
                DownloadProgressEvent {
                    id: id.clone(),
                    downloaded_bytes,
                    total_bytes,
                    speed_bytes_per_sec: 0,
                    segment_id: seg_id,
                    segment_progress: pct,
                },
            );
        }

        if stats.finished {
            break;
        }
        tokio::time::sleep(std::time::Duration::from_millis(600)).await;
    }

    Ok(())
}
