use std::time::Duration;
use tauri::{AppHandle, Emitter};

fn is_downloadable_url(text: &str) -> bool {
    let trimmed = text.trim();
    let lower = trimmed.to_lowercase();
    if lower.starts_with("magnet:?xt=") {
        return true;
    }
    if !(lower.starts_with("http://") || lower.starts_with("https://")) {
        return false;
    }
    if trimmed.contains('\n') || trimmed.contains(' ') {
        return false;
    }
    let path = lower.split('?').next().unwrap_or("");
    let exts = [
        ".zip", ".rar", ".7z", ".tar", ".gz", ".xz", ".iso", ".img", ".exe", ".msi", ".apk",
        ".dmg", ".mp4", ".mkv", ".mov", ".webm", ".mp3", ".flac", ".wav", ".aac", ".pdf",
        ".docx", ".xlsx", ".pptx", ".csv", ".jpg", ".jpeg", ".png", ".webp", ".bin", ".torrent",
    ];
    let video_sites = [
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
    exts.iter().any(|ext| path.ends_with(ext))
        || video_sites.iter().any(|h| lower.contains(h))
        || lower.contains("download=")
        || lower.contains("export=download")
        || lower.contains("dl=1")
        || path.contains("/download/")
}

#[cfg(windows)]
fn read_clipboard_text() -> Option<String> {
    const CF_UNICODETEXT: u32 = 13;

    #[link(name = "user32")]
    extern "system" {
        fn OpenClipboard(hWndNewOwner: isize) -> i32;
        fn CloseClipboard() -> i32;
        fn GetClipboardData(uFormat: u32) -> isize;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalLock(hMem: isize) -> *const u16;
        fn GlobalUnlock(hMem: isize) -> i32;
    }

    unsafe {
        if OpenClipboard(0) == 0 {
            return None;
        }
        let handle = GetClipboardData(CF_UNICODETEXT);
        if handle == 0 {
            CloseClipboard();
            return None;
        }
        let ptr = GlobalLock(handle);
        if ptr.is_null() {
            CloseClipboard();
            return None;
        }
        let mut len = 0usize;
        while *ptr.add(len) != 0 {
            len += 1;
            if len > 4096 {
                break;
            }
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        let text = String::from_utf16_lossy(slice);
        GlobalUnlock(handle);
        CloseClipboard();
        Some(text)
    }
}

#[cfg(not(windows))]
fn read_clipboard_text() -> Option<String> {
    None
}

pub fn spawn_clipboard_watcher(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        // Wait briefly for the UI event listener to mount, then check current clipboard too
        tokio::time::sleep(Duration::from_millis(1200)).await;
        let mut last_seen = String::new();

        loop {
            tokio::time::sleep(Duration::from_millis(850)).await;
            let Some(current) = read_clipboard_text() else {
                continue;
            };
            let trimmed = current.trim().to_string();
            if trimmed.is_empty() || trimmed == last_seen {
                continue;
            }
            last_seen = trimmed.clone();

            if is_downloadable_url(&trimmed) {
                let _ = app.emit("clipboard-url-detected", trimmed);
            }
        }
    });
}
