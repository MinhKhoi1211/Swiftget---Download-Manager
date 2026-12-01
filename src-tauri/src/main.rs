#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;
mod downloader;

#[tauri::command]
async fn start_download(
    app: tauri::AppHandle,
    id: String,
    url: String,
    segments: usize,
) -> Result<(), String> {
    downloader::spawn_segmented_download(app, id, url, segments).await
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            bridge::spawn_bridge_server(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![start_download])
        .run(tauri::generate_context!())
        .expect("error while running SwiftGet");
}
