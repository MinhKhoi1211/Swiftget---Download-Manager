use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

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
    pub referrer: Option<String>,
    pub total_bytes: u64,
    pub segments: usize,
}

async fn read_http_request(socket: &mut tokio::net::TcpStream) -> Option<String> {
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0u8; 4096];
    let mut header_end: Option<usize> = None;
    let mut expected_len: usize = 0;

    loop {
        if buf.len() >= 65536 {
            break;
        }
        let n = match tokio::time::timeout(
            std::time::Duration::from_secs(2),
            socket.read(&mut chunk),
        )
        .await
        {
            Ok(Ok(n)) => n,
            _ => break,
        };
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);

        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                header_end = Some(pos + 4);
                let headers_str = String::from_utf8_lossy(&buf[..pos]);
                for line in headers_str.lines() {
                    if let Some((k, v)) = line.split_once(':') {
                        if k.trim().eq_ignore_ascii_case("content-length") {
                            expected_len = v.trim().parse::<usize>().unwrap_or(0);
                        }
                    }
                }
            }
        }

        if let Some(end) = header_end {
            if buf.len() >= end + expected_len {
                break;
            }
        }
    }

    if buf.is_empty() {
        None
    } else {
        Some(String::from_utf8_lossy(&buf).to_string())
    }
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
                let Some(raw) = read_http_request(&mut socket).await else {
                    return;
                };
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
                                .map(|s| crate::security::sanitize_filename(&s))
                                .unwrap_or_else(|| crate::security::filename_from_url(&payload.url));
                            let segments = payload.segments.unwrap_or(8).clamp(1, 16);
                            let total_bytes = payload.total_bytes.unwrap_or(0);

                            let _ = app_handle.emit(
                                "browser-download",
                                BrowserDownloadEvent {
                                    id,
                                    url: payload.url,
                                    file_name,
                                    referrer: payload.referrer,
                                    total_bytes,
                                    segments,
                                },
                            );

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
