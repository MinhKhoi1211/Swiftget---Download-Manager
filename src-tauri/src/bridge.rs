use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use crate::downloader;

#[derive(Debug, Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BrowserDownloadPayload {
    pub url: String,
    pub file_name: Option<String>,
    pub referrer: Option<String>,
    pub total_bytes: Option<u64>,
    pub segments: Option<usize>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BrowserDownloadEvent {
    pub id: String,
    pub url: String,
    pub file_name: String,
    pub total_bytes: u64,
    pub segments: usize,
}

pub fn spawn_bridge_server(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let listener = match TcpListener::bind("127.0.0.1:47821").await {
            Ok(l) => l,
            Err(e) => {
                eprintln!("SwiftGet bridge failed to bind 127.0.0.1:47821: {e}");
                return;
            }
        };

        loop {
            let Ok((mut socket, _)) = listener.accept().await else {
                continue;
            };
            let app_handle = app.clone();

            tokio::spawn(async move {
                let mut buf = vec![0u8; 16384];
                let Ok(n) = socket.read(&mut buf).await else {
                    return;
                };
                if n == 0 {
                    return;
                }

                let raw = String::from_utf8_lossy(&buf[..n]);
                let first_line = raw.lines().next().unwrap_or("");

                // Handle CORS preflight
                if first_line.starts_with("OPTIONS ") {
                    let resp = "HTTP/1.1 204 No Content\r\n\
                        Access-Control-Allow-Origin: *\r\n\
                        Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n\
                        Access-Control-Allow-Headers: Content-Type\r\n\
                        Connection: close\r\n\r\n";
                    let _ = socket.write_all(resp.as_bytes()).await;
                    return;
                }

                if first_line.starts_with("GET /health") {
                    let body = r#"{"status":"ok","app":"SwiftGet"}"#;
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\n\
                        Content-Type: application/json\r\n\
                        Access-Control-Allow-Origin: *\r\n\
                        Content-Length: {}\r\n\
                        Connection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = socket.write_all(resp.as_bytes()).await;
                    return;
                }

                if first_line.starts_with("POST /enqueue") {
                    let body_str = raw.split("\r\n\r\n").nth(1).unwrap_or("").trim();
                    match serde_json::from_str::<BrowserDownloadPayload>(body_str) {
                        Ok(payload) if !payload.url.is_empty() => {
                            let id = format!(
                                "br-{}",
                                std::time::SystemTime::now()
                                    .duration_since(std::time::UNIX_EPOCH)
                                    .map(|d| d.as_millis())
                                    .unwrap_or(0)
                            );
                            let file_name = payload
                                .file_name
                                .filter(|s| !s.trim().is_empty())
                                .unwrap_or_else(|| {
                                    payload
                                        .url
                                        .split('/')
                                        .last()
                                        .and_then(|s| s.split('?').next())
                                        .filter(|s| !s.is_empty())
                                        .unwrap_or("download.bin")
                                        .to_string()
                                });
                            let segments = payload.segments.unwrap_or(8).clamp(1, 16);
                            let total_bytes = payload.total_bytes.unwrap_or(0);

                            let _ = app_handle.emit(
                                "browser-download",
                                BrowserDownloadEvent {
                                    id: id.clone(),
                                    url: payload.url.clone(),
                                    file_name: file_name.clone(),
                                    total_bytes,
                                    segments,
                                },
                            );

                            let dl_app = app_handle.clone();
                            let dl_url = payload.url.clone();
                            tauri::async_runtime::spawn(async move {
                                if let Err(e) = downloader::spawn_segmented_download(
                                    dl_app,
                                    id,
                                    dl_url,
                                    segments,
                                    None,
                                )
                                .await
                                {
                                    eprintln!("Segmented download error: {e}");
                                }
                            });

                            let ok_body = r#"{"accepted":true}"#;
                            let resp = format!(
                                "HTTP/1.1 200 OK\r\n\
                                Content-Type: application/json\r\n\
                                Access-Control-Allow-Origin: *\r\n\
                                Content-Length: {}\r\n\
                                Connection: close\r\n\r\n{}",
                                ok_body.len(),
                                ok_body
                            );
                            let _ = socket.write_all(resp.as_bytes()).await;
                        }
                        _ => {
                            let err_body = r#"{"accepted":false,"error":"invalid payload"}"#;
                            let resp = format!(
                                "HTTP/1.1 400 Bad Request\r\n\
                                Content-Type: application/json\r\n\
                                Access-Control-Allow-Origin: *\r\n\
                                Content-Length: {}\r\n\
                                Connection: close\r\n\r\n{}",
                                err_body.len(),
                                err_body
                            );
                            let _ = socket.write_all(resp.as_bytes()).await;
                        }
                    }
                    return;
                }

                let resp = "HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n";
                let _ = socket.write_all(resp.as_bytes()).await;
            });
        }
    });
}
