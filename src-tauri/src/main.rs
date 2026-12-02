#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;
mod browser_sync;
mod clipboard_watch;
mod downloader;
mod security;
mod torrent;
mod ytdlp;

use tauri::Emitter;

#[tauri::command]
async fn start_download(
    app: tauri::AppHandle,
    id: String,
    url: String,
    segments: usize,
    target_dir: Option<String>,
) -> Result<(), String> {
    let trimmed = url.trim().to_string();
    if trimmed.is_empty() {
        return Err("Download URL cannot be empty".into());
    }
    let lower = trimmed.to_lowercase();
    if lower.starts_with("magnet:") || lower.ends_with(".torrent") {
        torrent::spawn_torrent_url(app, id, trimmed, target_dir).await
    } else if ytdlp::is_video_site_url(&trimmed) {
        ytdlp::spawn_ytdlp_download(app, id, trimmed, target_dir).await
    } else if lower.starts_with("http://") || lower.starts_with("https://") {
        downloader::spawn_segmented_download(app, id, trimmed, segments, target_dir).await
    } else {
        Err(format!("Unsupported URL scheme: {trimmed}"))
    }
}

#[tauri::command]
fn cancel_download(id: String) -> bool {
    downloader::cancel_download(&id)
}

#[tauri::command]
async fn start_torrent_file(
    app: tauri::AppHandle,
    id: String,
    bytes: Vec<u8>,
    target_dir: Option<String>,
) -> Result<(), String> {
    torrent::spawn_torrent_bytes(app, id, bytes, target_dir).await
}

#[tauri::command]
async fn scan_file_virus(file_path: String) -> security::VirusScanResult {
    tokio::task::spawn_blocking(move || security::scan_file_with_defender(&file_path))
        .await
        .unwrap_or_else(|e| security::VirusScanResult {
            status: "error".into(),
            detail: e.to_string(),
        })
}

#[tauri::command]
fn open_file(file_path: String) -> Result<(), String> {
    security::open_file_in_os(&file_path)
}

#[tauri::command]
fn open_folder(file_path: String) -> Result<(), String> {
    security::open_folder_in_explorer(&file_path)
}

#[tauri::command]
async fn get_file_checksum(file_path: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || security::compute_sha256(&file_path))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_default_folders() -> security::DefaultFolders {
    security::get_default_folders()
}

#[tauri::command]
async fn pick_save_folder() -> Option<String> {
    tokio::task::spawn_blocking(security::pick_folder_dialog)
        .await
        .ok()
        .flatten()
}

#[tauri::command]
async fn probe_url(url: String) -> security::UrlProbeInfo {
    security::probe_url_metadata(&url).await
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            let _ = security::register_magnet_handler();
            bridge::spawn_bridge_server(handle.clone());
            browser_sync::spawn_history_watcher(handle.clone());
            clipboard_watch::spawn_clipboard_watcher(handle.clone());

            // Check if launched via magnet: link or .torrent file
            if let Some(arg) = std::env::args().nth(1) {
                let lower = arg.to_lowercase();
                if lower.starts_with("magnet:") || lower.ends_with(".torrent") || lower.starts_with("http") {
                    let emit_handle = handle.clone();
                    tauri::async_runtime::spawn(async move {
                        tokio::time::sleep(std::time::Duration::from_millis(800)).await;
                        let _ = emit_handle.emit("clipboard-url-detected", arg);
                    });
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            start_download,
            cancel_download,
            start_torrent_file,
            scan_file_virus,
            open_file,
            open_folder,
            get_file_checksum,
            get_default_folders,
            pick_save_folder,
            probe_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running SwiftGet");
}
