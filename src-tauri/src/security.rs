use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VirusScanResult {
    pub status: String, // "clean" | "infected" | "unavailable" | "error"
    pub detail: String,
}

/// Runs Windows Defender targeted file scan (`MpCmdRun.exe -Scan -ScanType 3 -File <path>`).
pub fn scan_file_with_defender(file_path: &str) -> VirusScanResult {
    let path = Path::new(file_path);
    if !path.exists() {
        return VirusScanResult {
            status: "error".into(),
            detail: format!("File not found: {file_path}"),
        };
    }

    let defender_candidates = [
        r"C:\Program Files\Windows Defender\MpCmdRun.exe",
        r"C:\ProgramData\Microsoft\Windows Defender\Platform",
    ];

    let mut exe_path: Option<PathBuf> = None;
    if Path::new(defender_candidates[0]).exists() {
        exe_path = Some(PathBuf::from(defender_candidates[0]));
    } else if let Ok(entries) = std::fs::read_dir(defender_candidates[1]) {
        for entry in entries.flatten() {
            let candidate = entry.path().join("MpCmdRun.exe");
            if candidate.exists() {
                exe_path = Some(candidate);
            }
        }
    }

    let Some(mp_cmd) = exe_path else {
        return VirusScanResult {
            status: "unavailable".into(),
            detail: "Windows Defender MpCmdRun.exe not found on this system.".into(),
        };
    };

    match Command::new(mp_cmd)
        .args(["-Scan", "-ScanType", "3", "-File", file_path])
        .output()
    {
        Ok(out) => {
            let code = out.status.code().unwrap_or(-1);
            let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if code == 0 {
                VirusScanResult {
                    status: "clean".into(),
                    detail: "Windows Defender: No threats found.".into(),
                }
            } else if code == 2 {
                VirusScanResult {
                    status: "infected".into(),
                    detail: if stdout.is_empty() {
                        "Threat detected by Windows Defender!".into()
                    } else {
                        stdout
                    },
                }
            } else {
                VirusScanResult {
                    status: "error".into(),
                    detail: format!("Scan exited with code {code}: {stdout}"),
                }
            }
        }
        Err(e) => VirusScanResult {
            status: "error".into(),
            detail: e.to_string(),
        },
    }
}

#[cfg(windows)]
pub fn free_disk_bytes(path: &Path) -> Option<u64> {
    use std::os::windows::ffi::OsStrExt;

    #[link(name = "kernel32")]
    extern "system" {
        fn GetDiskFreeSpaceExW(
            lpDirectoryName: *const u16,
            lpFreeBytesAvailableToCaller: *mut u64,
            lpTotalNumberOfBytes: *mut u64,
            lpTotalNumberOfFreeBytes: *mut u64,
        ) -> i32;
    }

    let dir = if path.is_dir() {
        path
    } else {
        path.parent().unwrap_or_else(|| Path::new("C:\\"))
    };
    let wide: Vec<u16> = dir
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let mut free_avail: u64 = 0;
    let mut total: u64 = 0;
    let mut total_free: u64 = 0;
    let ok = unsafe {
        GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &mut free_avail,
            &mut total,
            &mut total_free,
        )
    };
    if ok != 0 {
        Some(free_avail)
    } else {
        None
    }
}

#[cfg(not(windows))]
pub fn free_disk_bytes(_path: &Path) -> Option<u64> {
    None
}

/// Registers SwiftGet in HKCU as the handler for `magnet:` links (no Admin required).
pub fn register_magnet_handler() -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe_str = exe.to_string_lossy();
    let cmd = format!("\"{exe_str}\" \"%1\"");

    let commands: [(&[&str], &str); 3] = [
        (&["add", r"HKCU\Software\Classes\magnet", "/ve", "/d", "URL:Magnet Protocol", "/f"], "magnet class"),
        (&["add", r"HKCU\Software\Classes\magnet", "/v", "URL Protocol", "/d", "", "/f"], "URL Protocol"),
        (&["add", r"HKCU\Software\Classes\magnet\shell\open\command", "/ve", "/d", &cmd, "/f"], "open command"),
    ];

    for (args, label) in commands {
        let out = Command::new("reg").args(args).output().map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Err(format!("Failed to register {label}"));
        }
    }
    Ok(())
}

pub fn open_file_in_os(file_path: &str) -> Result<(), String> {
    if !Path::new(file_path).exists() {
        return Err(format!("File not found: {file_path}"));
    }
    Command::new("cmd")
        .args(["/C", "start", "", file_path])
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn open_folder_in_explorer(file_path: &str) -> Result<(), String> {
    let p = Path::new(file_path);
    if p.exists() {
        Command::new("explorer")
            .arg(format!("/select,{file_path}"))
            .spawn()
            .map_err(|e| e.to_string())?;
    } else if let Some(dir) = dirs::download_dir() {
        Command::new("explorer")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn compute_sha256(file_path: &str) -> Result<String, String> {
    if !Path::new(file_path).exists() {
        return Err(format!("File not found: {file_path}"));
    }
    let out = Command::new("certutil")
        .args(["-hashfile", file_path, "SHA256"])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err("Failed to compute SHA-256 hash".into());
    }
    let stdout = String::from_utf8_lossy(&out.stdout);
    let hash_line = stdout
        .lines()
        .nth(1)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Could not parse SHA-256 output".to_string())?;
    Ok(hash_line)
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DefaultFolders {
    pub downloads: String,
    pub music: String,
    pub videos: String,
    pub documents: String,
    pub desktop: String,
}

pub fn get_default_folders() -> DefaultFolders {
    let dl = dirs::download_dir()
        .unwrap_or_else(|| PathBuf::from(r"C:\Downloads"))
        .to_string_lossy()
        .to_string();
    DefaultFolders {
        downloads: dl.clone(),
        music: dirs::audio_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|| dl.clone()),
        videos: dirs::video_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|| dl.clone()),
        documents: dirs::document_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_else(|| dl.clone()),
        desktop: dirs::desktop_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or(dl),
    }
}

pub fn pick_folder_dialog() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Choose where SwiftGet should save this file")
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

pub const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

pub fn build_http_client(total_timeout_secs: Option<u64>) -> reqwest::Client {
    let mut builder = reqwest::Client::builder()
        .user_agent(BROWSER_USER_AGENT)
        .connect_timeout(std::time::Duration::from_secs(15))
        .read_timeout(std::time::Duration::from_secs(30))
        .tcp_nodelay(true);
    if let Some(secs) = total_timeout_secs {
        builder = builder.timeout(std::time::Duration::from_secs(secs));
    }
    builder.build().unwrap_or_else(|_| reqwest::Client::new())
}

fn percent_decode_lossy(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(h), Some(l)) = (
                (bytes[i + 1] as char).to_digit(16),
                (bytes[i + 2] as char).to_digit(16),
            ) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

pub fn sanitize_filename(name: &str) -> String {
    let leaf = name.rsplit(['/', '\\']).next().unwrap_or(name);
    let decoded = percent_decode_lossy(leaf);
    let cleaned: String = decoded
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if (c as u32) < 0x20 => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_end_matches(['.', ' ']);
    if trimmed.is_empty() {
        "download.bin".to_string()
    } else {
        trimmed.to_string()
    }
}

pub fn filename_from_url(url: &str) -> String {
    let without_frag = url.split('#').next().unwrap_or(url);
    let without_query = without_frag.split('?').next().unwrap_or(without_frag);
    let last = without_query
        .rsplit('/')
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or("download.bin");
    sanitize_filename(last)
}

pub fn parse_content_disposition_filename(header_val: &str) -> Option<String> {
    let mut ext_name: Option<String> = None;
    let mut plain_name: Option<String> = None;

    for part in header_val.split(';') {
        let p = part.trim();
        let lower = p.to_ascii_lowercase();
        if lower.starts_with("filename*=") {
            let val = p["filename*=".len()..].trim().trim_matches('"').trim_matches('\'');
            let encoded = val.split("''").nth(1).unwrap_or(val);
            let sanitized = sanitize_filename(encoded);
            if sanitized != "download.bin" {
                ext_name = Some(sanitized);
            }
        } else if lower.starts_with("filename=") {
            let val = p["filename=".len()..].trim().trim_matches('"').trim_matches('\'');
            if !val.is_empty() {
                let sanitized = sanitize_filename(val);
                if sanitized != "download.bin" {
                    plain_name = Some(sanitized);
                }
            }
        }
    }

    ext_name.or(plain_name)
}

#[derive(Debug, Clone)]
pub struct HttpProbeResult {
    pub final_url: String,
    pub file_name: Option<String>,
    pub content_type: Option<String>,
    pub total_bytes: u64,
    pub supports_ranges: bool,
}

fn parse_content_range_total(headers: &reqwest::header::HeaderMap) -> Option<u64> {
    headers
        .get(reqwest::header::CONTENT_RANGE)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| s.rsplit('/').next())
        .and_then(|total| total.trim().parse::<u64>().ok())
}

pub async fn probe_http_target(
    client: &reqwest::Client,
    url: &str,
) -> Result<HttpProbeResult, String> {
    let head_res = client.head(url).send().await;
    if let Ok(head) = head_res {
        if head.status().is_success() {
            let final_url = head.url().to_string();
            let headers = head.headers();
            let content_type = headers
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.split(';').next().unwrap_or(s).trim().to_lowercase());
            let total_bytes = headers
                .get(reqwest::header::CONTENT_LENGTH)
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u64>().ok())
                .unwrap_or(0);
            let supports_ranges = headers
                .get(reqwest::header::ACCEPT_RANGES)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.eq_ignore_ascii_case("bytes"))
                .unwrap_or(false);
            let file_name = headers
                .get(reqwest::header::CONTENT_DISPOSITION)
                .and_then(|v| v.to_str().ok())
                .and_then(parse_content_disposition_filename);

            return Ok(HttpProbeResult {
                final_url,
                file_name,
                content_type,
                total_bytes,
                supports_ranges,
            });
        }
    }

    // Fallback to GET with Range: bytes=0-0 for servers that reject HEAD
    let resp = client
        .get(url)
        .header(reqwest::header::RANGE, "bytes=0-0")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !resp.status().is_success() {
        return Err(format!(
            "Server returned HTTP {} {}",
            resp.status().as_u16(),
            resp.status().canonical_reason().unwrap_or("")
        ));
    }

    let status = resp.status();
    let final_url = resp.url().to_string();
    let headers = resp.headers();
    let content_type = headers
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.split(';').next().unwrap_or(s).trim().to_lowercase());
    let file_name = headers
        .get(reqwest::header::CONTENT_DISPOSITION)
        .and_then(|v| v.to_str().ok())
        .and_then(parse_content_disposition_filename);

    let (total_bytes, supports_ranges) = if status == reqwest::StatusCode::PARTIAL_CONTENT {
        let total = parse_content_range_total(headers).unwrap_or(0);
        (total, true)
    } else {
        let total = headers
            .get(reqwest::header::CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(0);
        let ranges = headers
            .get(reqwest::header::ACCEPT_RANGES)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.eq_ignore_ascii_case("bytes"))
            .unwrap_or(false);
        (total, ranges)
    };

    Ok(HttpProbeResult {
        final_url,
        file_name,
        content_type,
        total_bytes,
        supports_ranges,
    })
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UrlProbeInfo {
    pub file_name: Option<String>,
    pub content_type: Option<String>,
    pub total_bytes: u64,
}

pub async fn probe_url_metadata(url: &str) -> UrlProbeInfo {
    let client = build_http_client(Some(8));
    match probe_http_target(&client, url).await {
        Ok(info) => UrlProbeInfo {
            file_name: info.file_name,
            content_type: info.content_type,
            total_bytes: info.total_bytes,
        },
        Err(_) => UrlProbeInfo {
            file_name: None,
            content_type: None,
            total_bytes: 0,
        },
    }
}
