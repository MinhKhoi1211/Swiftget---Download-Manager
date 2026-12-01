#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;
mod browser_sync;
mod downloader;
mod security;
mod torrent;

#[tauri::command]
async fn start_download(
    app: tauri::AppHandle,
    id: String,
    url: String,
    segments: usize,
    target_dir: Option<String>,
) -> Result<(), String> {
    let lower = url.to_lowercase();
    if lower.starts_with("magnet:") || lower.ends_with(".torrent") {
        torrent::spawn_torrent_url(app, id, url, target_dir).await
    } else {
        downloader::spawn_segmented_download(app, id, url, segments, target_dir).await
    }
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

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            bridge::spawn_bridge_server(handle.clone());
            browser_sync::spawn_history_watcher(handle);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            start_download,
            start_torrent_file,
            scan_file_virus
        ])
        .run(tauri::generate_context!())
        .expect("error while running SwiftGet");
}
