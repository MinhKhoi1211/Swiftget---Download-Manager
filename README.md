# SwiftGet Download Manager

A fast, tactile **Neumorphic Windows Download Manager** built with **Tauri v2 (Rust + React + TypeScript)**.

## Previews

### Light Mode (Active Downloads)
![SwiftGet Light Mode](docs/previews/light-mode.png)

### Dark Mode (Empty State & Idle Mascot)
![SwiftGet Dark Mode](docs/previews/dark-mode.png)

---

## Features

- **Multi-Segment Downloading (`src-tauri/src/downloader.rs`):** Parallel HTTP `Range` requests (up to 16 connections) writing directly to `.part` files with real-time segment progress visualization.
- **Extensionless Browser Sync (`src-tauri/src/browser_sync.rs`):** Automatically monitors active downloads from **Chrome, Edge, and Brave** (regardless of which folder or drive you save to) and syncs them into SwiftGet.
- **Optional Browser Extension (`browser-extension/`):** Manifest V3 connector for Chrome/Edge to intercept downloads before they start or send links via right-click *"Download with SwiftGet"*.
- **Windows Defender Virus Scan (`src-tauri/src/security.rs`):** One-click **Scan** button on completed files using `MpCmdRun.exe`.
- **Low Disk Space Guard:** Checks target drive free space via Windows `GetDiskFreeSpaceExW` and prompts you to switch drives/folders if storage runs low.
- **Light & Dark Neumorphism:** Matte 3D tactile UI with a Moon/Sun theme toggle and an **interactive mini mascot** (cursor eye-tracking, hop-and-wink on click, and reactive download moods).

---

## Development & Building

### Frontend Preview
```powershell
npm install
npm run dev
```
Open `http://localhost:1420` in your browser.

### Build Windows `.exe` (Local)
Requires Rust (`rustup`) and Visual Studio C++ Build Tools:
```powershell
npm run tauri build
```

### Build Windows `.exe` in the Cloud (GitHub Actions)
Push to `main` to trigger `.github/workflows/build.yml` on `windows-latest`, then download the **`swiftget-windows-exe`** artifact from the **Actions** tab.
