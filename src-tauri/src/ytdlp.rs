use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::{AppHandle, Emitter};

use crate::downloader::{
    is_cancelled, register_cancel_flag, DownloadCompleteEvent, DownloadErrorEvent,
    DownloadProgressEvent,
};

pub fn is_video_site_url(url: &str) -> bool {
    let lower = url.trim().to_lowercase();
    if !(lower.starts_with("http://") || lower.starts_with("https://")) {
        return false;
    }
    let hosts = [
        "youtube.com/watch",
        "youtube.com/shorts/",
        "youtu.be/",
        "m.youtube.com/watch",
        "tiktok.com/",
        "vimeo.com/",
        "twitch.tv/",
        "dailymotion.com/",
        "vlipsy.com/",
    ];
    hosts.iter().any(|h| lower.contains(h))
}

async fn ensure_ytdlp_binary() -> Result<PathBuf, String> {
    // 1. Check PATH first
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        if let Ok(out) = Command::new("where")
            .arg("yt-dlp.exe")
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            if out.status.success() {
                let first = String::from_utf8_lossy(&out.stdout)
                    .lines()
                    .next()
                    .unwrap_or("")
                    .trim()
                    .to_string();
                if !first.is_empty() && Path::new(&first).exists() {
                    return Ok(PathBuf::from(first));
                }
            }
        }
    }

    // 2. Check %LOCALAPPDATA%\SwiftGet\yt-dlp.exe
    let app_dir = dirs::data_local_dir()
        .unwrap_or_else(std::env::temp_dir)
        .join("SwiftGet");
    std::fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;
    let bin_path = app_dir.join("yt-dlp.exe");
    if bin_path.exists() {
        return Ok(bin_path);
    }

    // 3. Auto-download official yt-dlp.exe
    let client = reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    let resp = client
        .get("https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe")
        .send()
        .await
        .map_err(|e| format!("Failed to download yt-dlp.exe: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Failed to fetch yt-dlp.exe: HTTP {}", resp.status()));
    }

    let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
    tokio::fs::write(&bin_path, &bytes)
        .await
        .map_err(|e| format!("Failed to save yt-dlp.exe: {e}"))?;

    Ok(bin_path)
}

fn parse_size_bytes(token: &str) -> u64 {
    let t = token.trim().trim_start_matches('~');
    let mut num_end = 0;
    for (idx, ch) in t.char_indices() {
        if ch.is_ascii_digit() || ch == '.' {
            num_end = idx + ch.len_utf8();
        } else {
            break;
        }
    }
    let val: f64 = t[..num_end].parse().unwrap_or(0.0);
    let unit = t[num_end..].trim().to_lowercase();
    let mult = match unit.as_str() {
        "kib" | "kb" => 1024.0,
        "mib" | "mb" => 1024.0 * 1024.0,
        "gib" | "gb" => 1024.0 * 1024.0 * 1024.0,
        _ => 1.0,
    };
    (val * mult) as u64
}

pub async fn spawn_ytdlp_download(
    app: AppHandle,
    id: String,
    url: String,
    target_dir: Option<String>,
) -> Result<(), String> {
    let bin = match ensure_ytdlp_binary().await {
        Ok(b) => b,
        Err(e) => {
            let _ = app.emit(
                "download-error",
                DownloadErrorEvent {
                    id,
                    error: e.clone(),
                },
            );
            return Err(e);
        }
    };

    let downloads_dir = target_dir
        .map(PathBuf::from)
        .unwrap_or_else(|| dirs::video_dir().or_else(dirs::download_dir).unwrap_or_else(|| PathBuf::from(".")));
    std::fs::create_dir_all(&downloads_dir).map_err(|e| e.to_string())?;

    let output_tmpl = downloads_dir
        .join("%(title).120s.%(ext)s")
        .to_string_lossy()
        .to_string();

    let app_clone = app.clone();
    let id_clone = id.clone();
    let dir_clone = downloads_dir.clone();
    let _cancel_flag = register_cancel_flag(&id);

    let res = tokio::task::spawn_blocking(move || -> Result<String, String> {
        let mut cmd = Command::new(&bin);
        cmd.args([
            "--newline",
            "--no-playlist",
            "-f",
            "best[ext=mp4]/best",
            "-o",
            &output_tmpl,
            "--print",
            "after_move:filepath",
            &url,
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = cmd.spawn().map_err(|e| format!("Failed to start yt-dlp: {e}"))?;
        let stdout = child.stdout.take().ok_or("No stdout from yt-dlp")?;
        let reader = BufReader::new(stdout);
        let mut final_file = String::new();

        for line in reader.lines().map_while(Result::ok) {
            if is_cancelled(&id_clone) {
                let _ = child.kill();
                return Err("Download cancelled".into());
            }

            let trimmed = line.trim();
            if trimmed.starts_with("[download]") && trimmed.contains('%') {
                // Example: [download]  42.3% of   15.20MiB at    4.12MiB/s ETA 00:02
                let pct_str = trimmed
                    .split_whitespace()
                    .find(|w| w.ends_with('%'))
                    .unwrap_or("0%")
                    .trim_end_matches('%');
                let pct_f: f64 = pct_str.parse().unwrap_or(0.0);
                let pct_u8 = pct_f.clamp(0.0, 100.0) as u8;

                let parts: Vec<&str> = trimmed.split_whitespace().collect();
                let mut total_bytes = 0u64;
                let mut speed = 0u64;
                for (i, w) in parts.iter().enumerate() {
                    if *w == "of" && i + 1 < parts.len() {
                        total_bytes = parse_size_bytes(parts[i + 1]);
                    }
                    if *w == "at" && i + 1 < parts.len() {
                        speed = parse_size_bytes(parts[i + 1].trim_end_matches("/s"));
                    }
                }
                let downloaded_bytes = if total_bytes > 0 {
                    ((total_bytes as f64) * (pct_f / 100.0)) as u64
                } else {
                    0
                };

                for seg_id in 0..8 {
                    let _ = app_clone.emit(
                        "download-progress",
                        DownloadProgressEvent {
                            id: id_clone.clone(),
                            downloaded_bytes,
                            total_bytes,
                            speed_bytes_per_sec: speed,
                            segment_id: seg_id,
                            segment_progress: pct_u8,
                        },
                    );
                }
            } else if !trimmed.is_empty() && !trimmed.starts_with('[') {
                final_file = trimmed.to_string();
            }
        }

        let status = child.wait().map_err(|e| e.to_string())?;
        if !status.success() {
            let mut err_msg = String::new();
            if let Some(mut stderr) = child.stderr.take() {
                let _ = std::io::Read::read_to_string(&mut stderr, &mut err_msg);
            }
            return Err(if err_msg.trim().is_empty() {
                format!("yt-dlp exited with status {status}")
            } else {
                err_msg.trim().to_string()
            });
        }

        if final_file.is_empty() {
            final_file = dir_clone.to_string_lossy().to_string();
        }
        Ok(final_file)
    })
    .await
    .map_err(|e| e.to_string())?;

    match res {
        Ok(file_path) => {
            let total = std::fs::metadata(&file_path).map(|m| m.len()).unwrap_or(0);
            let _ = app.emit(
                "download-complete",
                DownloadCompleteEvent {
                    id,
                    file_path,
                    total_bytes: total,
                },
            );
            Ok(())
        }
        Err(err) => {
            let _ = app.emit("download-error", DownloadErrorEvent { id, error: err.clone() });
            Err(err)
        }
    }
}
