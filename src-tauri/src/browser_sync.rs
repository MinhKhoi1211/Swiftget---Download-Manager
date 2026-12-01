use rusqlite::Connection;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SyncedBrowserDownload {
    pub id: String,
    pub file_name: String,
    pub target_path: String,
    pub url: String,
    pub received_bytes: u64,
    pub total_bytes: u64,
    pub status: String, // "downloading" | "completed" | "failed"
    pub browser: String,
}

fn candidate_history_paths() -> Vec<(&'static str, PathBuf)> {
    let Some(local_app_data) = dirs::data_local_dir() else {
        return Vec::new();
    };
    vec![
        (
            "Chrome",
            local_app_data.join(r"Google\Chrome\User Data\Default\History"),
        ),
        (
            "Edge",
            local_app_data.join(r"Microsoft\Edge\User Data\Default\History"),
        ),
        (
            "Brave",
            local_app_data.join(r"BraveSoftware\Brave-Browser\User Data\Default\History"),
        ),
    ]
}

fn read_browser_history(browser: &str, history_path: &PathBuf) -> Vec<SyncedBrowserDownload> {
    if !history_path.exists() {
        return Vec::new();
    }

    // Copy to temp so we never lock the browser's live SQLite DB
    let temp_copy = std::env::temp_dir().join(format!("swiftget_{browser}_history.db"));
    if std::fs::copy(history_path, &temp_copy).is_err() {
        return Vec::new();
    }

    let Ok(conn) = Connection::open(&temp_copy) else {
        let _ = std::fs::remove_file(&temp_copy);
        return Vec::new();
    };

    let mut out = Vec::new();
    let query = "
        SELECT d.id, d.target_path, d.received_bytes, d.total_bytes, d.state,
               COALESCE((SELECT u.url FROM downloads_url_chains u WHERE u.id = d.id ORDER BY u.chain_index DESC LIMIT 1), '')
        FROM downloads d
        ORDER BY d.start_time DESC
        LIMIT 15
    ";

    if let Ok(mut stmt) = conn.prepare(query) {
        if let Ok(rows) = stmt.query_map([], |row| {
            let row_id: i64 = row.get(0)?;
            let target_path: String = row.get(1)?;
            let received: i64 = row.get(2)?;
            let total: i64 = row.get(3)?;
            let state: i64 = row.get(4)?;
            let url: String = row.get(5)?;
            Ok((row_id, target_path, received, total, state, url))
        }) {
            for r in rows.flatten() {
                let (row_id, target_path, received, total, state, url) = r;
                if target_path.is_empty() {
                    continue;
                }
                let file_name = PathBuf::from(&target_path)
                    .file_name()
                    .and_then(|s| s.to_str())
                    .unwrap_or("download.bin")
                    .to_string();
                // Chrome/Edge download state: 0=in_progress, 1=complete, 2=cancelled, 3=interrupted
                let status = match state {
                    0 => "downloading",
                    1 => "completed",
                    _ => "failed",
                }
                .to_string();

                out.push(SyncedBrowserDownload {
                    id: format!("hist-{browser}-{row_id}"),
                    file_name,
                    target_path,
                    url,
                    received_bytes: received.max(0) as u64,
                    total_bytes: total.max(0) as u64,
                    status,
                    browser: browser.to_string(),
                });
            }
        }
    }

    drop(conn);
    let _ = std::fs::remove_file(&temp_copy);
    out
}

pub fn spawn_history_watcher(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut last_seen: HashMap<String, SyncedBrowserDownload> = HashMap::new();
        let mut tracked_active_ids: HashSet<String> = HashSet::new();

        loop {
            for (browser, path) in candidate_history_paths() {
                let entries = read_browser_history(browser, &path);
                for entry in entries {
                    // Only sync downloads that are currently active (or were active since app launch)
                    if entry.status == "downloading" {
                        tracked_active_ids.insert(entry.id.clone());
                    }
                    if !tracked_active_ids.contains(&entry.id) {
                        continue;
                    }

                    let changed = match last_seen.get(&entry.id) {
                        Some(prev) => prev != &entry,
                        None => true,
                    };
                    if changed {
                        last_seen.insert(entry.id.clone(), entry.clone());
                        let _ = app.emit("browser-history-sync", entry);
                    }
                }
            }
            tokio::time::sleep(std::time::Duration::from_secs(2)).await;
        }
    });
}
