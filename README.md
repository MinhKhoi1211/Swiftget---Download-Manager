<div align="center">

<img src="src/assets/icons/swiftget-logo.svg" alt="SwiftGet Logo" width="84" height="84" />

# SwiftGet Download Manager

**A fast, lightweight Windows download manager with a tactile Neumorphic UI, automatic browser sync, built-in virus scanning, and an interactive mini mascot.**

![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-335C67?style=for-the-badge)
![Theme](https://img.shields.io/badge/Theme-Light%20%26%20Dark%20Neumorphism-E09F3E?style=for-the-badge)
![Security](https://img.shields.io/badge/Security-Windows%20Defender%20Scan-9E2A2B?style=for-the-badge)

</div>

---

## Previews

### Light Mode (Active Downloads & Segment Inspector)
![SwiftGet Light Mode](docs/previews/light-mode.png)

### Dark Mode (Clean Slate & Idle Mascot)
![SwiftGet Dark Mode](docs/previews/dark-mode.png)

---

## Why SwiftGet?

Most download managers either look dated, consume heavy memory, or force you to install browser extensions just to keep track of your files. **SwiftGet** combines a native, low-footprint Windows engine with a warm, distraction-free interface designed for everyday speed and safety.

---

## Key Features

### 1. Multi-Segment Accelerated Downloading
- Splits supported HTTP/HTTPS files into **up to 16 parallel connections** (`8` by default) to saturate your available bandwidth.
- **Segment Connections Inspector:** Watch every active byte-range segment fill in real time alongside a **Live Throughput** graph.
- **Turbo Mode:** Toggle full-speed parallel mode on or off directly from the top toolbar.

### 2. Automatic Browser Download Sync (No Extension Required)
- SwiftGet automatically monitors active downloads from **Google Chrome**, **Microsoft Edge**, and **Brave**—even when you use **Save As...** to save files to different drives or custom folders.
- When no files are downloading on your device, the list stays clean and empty instead of cluttering your screen with old history.

### 3. Optional Browser Extension (1-Click Interception)
- Want SwiftGet to **take over** browser downloads automatically before the browser starts them?
- Load the included `browser-extension` folder in Chrome or Edge to:
  - Intercept new downloads automatically and route them through SwiftGet's 8-segment engine.
  - Right-click any link on a webpage and choose **"Download with SwiftGet"**.
  - Check live connection status and toggle interception from the toolbar popup.

### 4. Built-In Virus Check (Windows Defender)
- Completed files display a **Scan** button right on the download card.
- Clicking **Scan** runs a targeted **Windows Defender** check on that specific file and updates its status badge to **Clean** or **Threat!**.

### 5. Low Disk Space Guard
- Before writing a file, SwiftGet checks available free space on your destination drive.
- If the drive doesn't have enough room, SwiftGet **pauses the download automatically** and prompts you to switch to another drive or folder (such as `D:\Downloads`) without losing your task.

### 6. Light & Dark Neumorphism + Interactive Mascot
- Switch seamlessly between warm **Sandstone Light Mode** and **Slate Dark Mode** using the Moon/Sun button in the title bar (your preference is saved automatically).
- **Interactive Mini Mascot:**
  - Follows your cursor with its eyes as you move around the app.
  - Reacts to your queue (`Zooming!` with speed readout, `All done!`, `Chilling...`, or `Retrying...`).
  - Click the mascot (or press `Enter`/`Space` when focused) for a hop-and-wink animation and quick feature tips.

---

## Getting Started

### Option A: Desktop App (`.exe` / Installer)
1. Download the latest **`swiftget-windows-exe`** package from the repository's **Releases** (or **Actions** artifacts).
2. Extract and run **`swiftget.exe`** (or run the `.exe` / `.msi` installer).
3. *(Optional)* To enable automatic download interception in Chrome/Edge:
   - Open `chrome://extensions` or `edge://extensions`
   - Enable **Developer mode**
   - Click **Load unpacked** and select the **`browser-extension`** folder.

---

## Quick User Guide

| Action | How to Do It |
| :--- | :--- |
| **Start a download** | Click **+ Add URL**, paste any HTTP/HTTPS link, choose parallel segments (1–16), and click **Start Download**. |
| **Pause / Resume / Remove** | Select a download card and use **Resume**, **Pause**, or **Delete** in the top toolbar. |
| **Filter your list** | Use the left sidebar to filter by status (**All Downloads**, **Active**, **Queued**, **Completed**, **Failed**) or category (**Videos**, **Audio**, **Documents**, **Programs**, **Archives**). |
| **Search downloads** | Type in **Search downloads...** to filter by filename instantly. |
| **Scan for viruses** | Click **Scan** on any completed download card to run a Windows Defender file check. |
| **Switch theme** | Click the **Moon / Sun** icon in the top-right title bar. |

---

## Privacy & Security

- **100% Local:** SwiftGet runs entirely on your Windows PC—no accounts, no cloud tracking, and no telemetry.
- **Safe Browser Sync:** Browser history is read from a temporary read-only snapshot so your browser's database is never locked or modified.
- **Local Virus Scanning:** Uses your PC's own built-in Windows Defender engine without uploading files anywhere.

---

## Frequently Asked Questions

<details>
<summary><strong>Do I have to install the browser extension?</strong></summary>

No. Without the extension, SwiftGet still automatically detects and syncs active downloads from Chrome, Edge, and Brave—including files saved to custom folders or external drives. The extension is only needed if you want SwiftGet to cancel the browser's built-in download and take over with multi-segment acceleration.

</details>

<details>
<summary><strong>What happens if my drive runs out of storage mid-download?</strong></summary>

SwiftGet checks free disk space before starting. If there isn't enough space, it pauses the download and opens a **Low Disk Space** prompt so you can pick another drive or folder and resume right away.

</details>

<details>
<summary><strong>Why is the download list empty when I open SwiftGet?</strong></summary>

By default, SwiftGet keeps the list clean when nothing is actively downloading on your device. As soon as you add a URL or start a download in your browser, it appears automatically.

</details>
