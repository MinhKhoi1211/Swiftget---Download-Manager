import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Play,
  Pause,
  Trash2,
  Search,
  Minus,
  Square,
  X,
  Moon,
  Sun,
  ShieldCheck,
  HardDrive,
  FolderDown,
  Settings as SettingsIcon,
  Download,
  Zap,
  Clock,
  CheckCircle2,
  AlertCircle,
  Film,
  Music,
  FileText,
  Cpu,
  Archive,
  LayoutGrid,
} from "lucide-react";
import swiftgetLogo from "./assets/icons/swiftget-logo.svg";
import { DownloadCategory, DownloadItem } from "./types";
import { Mascot } from "./components/Mascot";
import { FileTypeIcon } from "./components/FileTypeIcon";
import { ThroughputChart } from "./components/ThroughputChart";
import { AddUrlModal } from "./components/AddUrlModal";
import { ContextMenu } from "./components/ContextMenu";
import {
  SaveLocationModal,
  DefaultFolders,
  PendingDownload,
} from "./components/SaveLocationModal";
import {
  SettingsView,
  SwiftGetSettings,
  DEFAULT_SETTINGS,
} from "./components/SettingsView";

const INITIAL_ITEMS: DownloadItem[] = [];

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log10(bytes) / 3);
  const val = bytes / Math.pow(1000, i);
  return `${Number.isInteger(val) ? val : val.toFixed(1)} ${units[i]}`;
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim();
  return cleaned || "download.bin";
}

function guessCategory(fileName: string, url = "", contentType = ""): DownloadCategory {
  const lower = fileName.toLowerCase();
  const urlLower = url.toLowerCase();
  const mime = contentType.toLowerCase();

  if (
    mime.startsWith("video/") ||
    /\.(mp4|mkv|mov|webm|avi|flv|wmv|m4v|m3u8|ts)$/.test(lower) ||
    /(vlipsy\.com|youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|twitch\.tv|dailymotion\.com|\/video\/|mime=video)/i.test(
      urlLower
    )
  ) {
    return "videos";
  }
  if (
    mime.startsWith("audio/") ||
    /\.(mp3|flac|wav|aac|ogg|m4a|opus)$/.test(lower) ||
    /(soundcloud\.com|mime=audio)/i.test(urlLower)
  ) {
    return "audio";
  }
  if (
    mime.startsWith("text/") ||
    mime === "application/pdf" ||
    /\.(pdf|docx?|xlsx?|pptx?|txt|csv|epub)$/.test(lower)
  ) {
    return "documents";
  }
  if (
    mime.includes("zip") ||
    mime.includes("rar") ||
    mime.includes("7z") ||
    mime.includes("tar") ||
    mime.includes("gzip") ||
    /\.(zip|rar|7z|tar|gz|xz|bz2)$/.test(lower)
  ) {
    return "archives";
  }
  return "programs";
}

function isDownloadableClipboardUrl(text: string): boolean {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("magnet:?xt=")) return true;
  if (!(lower.startsWith("http://") || lower.startsWith("https://"))) return false;
  if (trimmed.includes("\n") || trimmed.includes(" ")) return false;
  const path = lower.split("?")[0] || "";
  const exts = [
    ".zip", ".rar", ".7z", ".tar", ".gz", ".xz", ".iso", ".img", ".exe", ".msi", ".apk",
    ".dmg", ".mp4", ".mkv", ".mov", ".webm", ".mp3", ".flac", ".wav", ".aac", ".pdf",
    ".docx", ".xlsx", ".pptx", ".csv", ".jpg", ".jpeg", ".png", ".webp", ".bin", ".torrent",
  ];
  return (
    exts.some((ext) => path.endsWith(ext)) ||
    /(youtube\.com\/watch|youtube\.com\/shorts\/|youtu\.be\/|tiktok\.com\/|vimeo\.com\/|twitch\.tv\/|dailymotion\.com\/|vlipsy\.com\/)/i.test(
      lower
    ) ||
    lower.includes("download=") ||
    lower.includes("export=download") ||
    lower.includes("dl=1") ||
    path.includes("/download/")
  );
}

export function App() {
  const [items, setItems] = useState<DownloadItem[]>(INITIAL_ITEMS);
  const [selectedId, setSelectedId] = useState<string>("1");
  const [filter, setFilter] = useState<string>("downloading");
  const [search, setSearch] = useState("");
  const [turboMode, setTurboMode] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [lowDiskPrompt, setLowDiskPrompt] = useState<{
    id: string;
    url: string;
    fileName: string;
    currentFolder: string;
    neededBytes: number;
    availableBytes: number;
    segments: number;
  } | null>(null);
  const [switchFolder, setSwitchFolder] = useState("D:\\Downloads");
  const [clipboardUrl, setClipboardUrl] = useState<string | null>(null);
  const [pendingSave, setPendingSave] = useState<PendingDownload | null>(null);
  const [defaultFolders, setDefaultFolders] = useState<DefaultFolders>({
    downloads: "C:\\Users\\Surface\\Downloads",
    music: "C:\\Users\\Surface\\Music",
    videos: "C:\\Users\\Surface\\Videos",
    documents: "C:\\Users\\Surface\\Documents",
    desktop: "C:\\Users\\Surface\\Desktop",
  });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: DownloadItem } | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const navRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState({ top: 0, left: 0, width: 0, height: 0, opacity: 0 });
  const [propertiesItem, setPropertiesItem] = useState<DownloadItem | null>(null);
  const [checksumInfo, setChecksumInfo] = useState<{ fileName: string; sha256: string } | null>(null);
  const [settings, setSettings] = useState<SwiftGetSettings>(() => {
    try {
      const raw = localStorage.getItem("swiftget-settings");
      const savedTheme = localStorage.getItem("swiftget-theme");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SwiftGetSettings>;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          theme:
            parsed.theme === "dark" || parsed.theme === "light"
              ? parsed.theme
              : savedTheme === "dark"
                ? "dark"
                : "light",
        };
      }
      return {
        ...DEFAULT_SETTINGS,
        theme: savedTheme === "dark" ? "dark" : "light",
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [theme, setTheme] = useState<"light" | "dark">(settings.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("swiftget-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const saveSettings = (next: SwiftGetSettings) => {
    setSettings(next);
    setTheme(next.theme);
    try {
      localStorage.setItem("swiftget-settings", JSON.stringify(next));
      localStorage.setItem("swiftget-theme", next.theme);
    } catch {
      // ignore storage errors
    }
  };

  const resetSettings = () => {
    const reset: SwiftGetSettings = {
      ...DEFAULT_SETTINGS,
      defaultDownloadFolder: defaultFolders.downloads || DEFAULT_SETTINGS.defaultDownloadFolder,
    };
    saveSettings(reset);
  };

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let unlistenBrowser: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;
    let unlistenComplete: (() => void) | undefined;
    let unlistenError: (() => void) | undefined;
    let unlistenHistory: (() => void) | undefined;
    let unlistenLowDisk: (() => void) | undefined;
    let unlistenClipboard: (() => void) | undefined;

    (async () => {
      if ("__TAURI_INTERNALS__" in window) {
        const { invoke } = await import("@tauri-apps/api/core");
        invoke<DefaultFolders>("get_default_folders")
          .then((folders) => {
            setDefaultFolders(folders);
            setSettings((prev) =>
              prev.defaultDownloadFolder === DEFAULT_SETTINGS.defaultDownloadFolder &&
              folders.downloads
                ? { ...prev, defaultDownloadFolder: folders.downloads }
                : prev
            );
          })
          .catch(() => {});
      }
      const { listen } = await import("@tauri-apps/api/event");
      unlistenClipboard = await listen<string>("clipboard-url-detected", (event) => {
        if (!settingsRef.current.autoCatchClipboard) return;
        setClipboardUrl(event.payload);
      });
      unlistenBrowser = await listen<{
        id: string;
        url: string;
        fileName: string;
        totalBytes: number;
        segments: number;
      }>("browser-download", (event) => {
        const p = event.payload;
        const pending: PendingDownload = {
          id: p.id,
          url: p.url,
          fileName: p.fileName,
          category: guessCategory(p.fileName),
          segments: p.segments || settingsRef.current.defaultSegments,
          totalBytes: p.totalBytes,
        };
        if (!settingsRef.current.askBeforeSave) {
          confirmSaveDownload(
            pending,
            pending.category,
            settingsRef.current.defaultDownloadFolder
          );
          return;
        }
        setPendingSave(pending);
      });

      unlistenHistory = await listen<{
        id: string;
        fileName: string;
        targetPath: string;
        url: string;
        receivedBytes: number;
        totalBytes: number;
        status: "downloading" | "completed" | "failed";
      }>("browser-history-sync", (event) => {
        if (!settingsRef.current.syncBrowserDownloads) return;
        const p = event.payload;
        setItems((prev) => {
          const exists = prev.some((i) => i.id === p.id);
          if (exists) {
            return prev.map((i) =>
              i.id === p.id
                ? {
                    ...i,
                    filePath: p.targetPath,
                    downloadedBytes: p.receivedBytes,
                    totalBytes: p.totalBytes || i.totalBytes,
                    status: p.status,
                  }
                : i
            );
          }
          return [
            {
              id: p.id,
              fileName: p.fileName,
              url: p.url,
              filePath: p.targetPath,
              category: guessCategory(p.fileName),
              totalBytes: p.totalBytes,
              downloadedBytes: p.receivedBytes,
              speedBytesPerSec: 0,
              status: p.status,
              etaSeconds: p.status === "completed" ? 0 : null,
              segments: Array.from({ length: 8 }, (_, id) => ({
                id,
                progress: p.status === "completed" ? 100 : 0,
                active: p.status === "downloading",
              })),
            },
            ...prev,
          ];
        });
      });

      unlistenLowDisk = await listen<{
        id: string;
        url: string;
        fileName: string;
        currentFolder: string;
        neededBytes: number;
        availableBytes: number;
        segments: number;
      }>("low-disk-space", (event) => {
        if (!settingsRef.current.lowDiskAlert) return;
        setLowDiskPrompt(event.payload);
        setItems((prev) =>
          prev.map((i) => (i.id === event.payload.id ? { ...i, status: "paused" } : i))
        );
      });

      unlistenProgress = await listen<{
        id: string;
        downloaded_bytes: number;
        total_bytes: number;
        speed_bytes_per_sec?: number;
        segment_id: number;
        segment_progress: number;
      }>("download-progress", (event) => {
        const p = event.payload;
        let completedItem: DownloadItem | undefined;
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== p.id) return item;
            const total = p.total_bytes || item.totalBytes;
            const done = total > 0 && p.downloaded_bytes >= total;
            const speed = p.speed_bytes_per_sec ?? item.speedBytesPerSec;
            const eta =
              done
                ? 0
                : total > 0 && speed > 0
                  ? Math.max(1, Math.round((total - p.downloaded_bytes) / speed))
                  : item.etaSeconds;
            const updated: DownloadItem = {
              ...item,
              totalBytes: total,
              downloadedBytes: p.downloaded_bytes,
              speedBytesPerSec: done ? 0 : speed,
              status: done ? "completed" : "downloading",
              etaSeconds: eta,
              segments: item.segments.map((seg) =>
                seg.id === p.segment_id
                  ? { ...seg, progress: p.segment_progress, active: !done }
                  : { ...seg, active: !done && seg.active }
              ),
            };
            if (done && item.status !== "completed" && !item.virusStatus) {
              completedItem = updated;
            }
            return updated;
          })
        );
        if (completedItem && settingsRef.current.autoScanDefender) {
          scanFileVirus(completedItem);
        }
      });

      unlistenComplete = await listen<{
        id: string;
        filePath: string;
        totalBytes: number;
      }>("download-complete", (event) => {
        const p = event.payload;
        let completedItem: DownloadItem | undefined;
        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== p.id) return item;
            const finalTotal = p.totalBytes || item.totalBytes || item.downloadedBytes;
            const updated: DownloadItem = {
              ...item,
              filePath: p.filePath || item.filePath,
              totalBytes: finalTotal,
              downloadedBytes: finalTotal,
              speedBytesPerSec: 0,
              status: "completed",
              etaSeconds: 0,
              segments: item.segments.map((seg) => ({
                ...seg,
                progress: 100,
                active: false,
              })),
            };
            if (item.status !== "completed" && !item.virusStatus) {
              completedItem = updated;
            }
            return updated;
          })
        );
        if (completedItem && settingsRef.current.autoScanDefender) {
          scanFileVirus(completedItem);
        }
      });

      unlistenError = await listen<{
        id: string;
        error: string;
      }>("download-error", (event) => {
        const p = event.payload;
        setItems((prev) =>
          prev.map((item) =>
            item.id === p.id
              ? {
                  ...item,
                  status: "failed",
                  speedBytesPerSec: 0,
                  etaSeconds: null,
                  virusDetail: p.error,
                }
              : item
          )
        );
      });
    })();

    return () => {
      unlistenBrowser?.();
      unlistenProgress?.();
      unlistenComplete?.();
      unlistenError?.();
      unlistenHistory?.();
      unlistenLowDisk?.();
      unlistenClipboard?.();
    };
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.fileName.toLowerCase().includes(search.toLowerCase());
      if (!matchesSearch) return false;
      if (filter === "all") return true;
      if (["downloading", "queued", "completed", "failed"].includes(filter)) {
        return item.status === filter;
      }
      return item.category === filter;
    });
  }, [items, filter, search]);

  const selectedItem = items.find((i) => i.id === selectedId) ?? filteredItems[0];
  const activeCount = items.filter((i) => i.status === "downloading").length;
  const queuedCount = items.filter((i) => i.status === "queued").length;

  const primarySpeedMb =
    selectedItem && selectedItem.status === "downloading"
      ? selectedItem.speedBytesPerSec / 1_000_000
      : (items.find((i) => i.status === "downloading")?.speedBytesPerSec ?? 0) / 1_000_000;

  const mascotMood =
    activeCount > 0
      ? "zooming"
      : items.some((i) => i.status === "failed")
        ? "error"
        : items.length > 0
          ? "completed"
          : "idle";

  const handleAddUrl = async (url: string, segCount: number) => {
    let fileName = url.split("/").pop()?.split("?")[0] || "download.bin";
    if (url.toLowerCase().startsWith("magnet:")) {
      const match = url.match(/[?&]dn=([^&]+)/i);
      fileName = match ? decodeURIComponent(match[1].replace(/\+/g, " ")) : "torrent-download";
    }

    let contentType = "";
    let totalBytes = 0;

    if ("__TAURI_INTERNALS__" in window && /^https?:\/\//i.test(url)) {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const probe = await invoke<{
          fileName: string | null;
          contentType: string | null;
          totalBytes: number;
        }>("probe_url", { url });
        if (probe.fileName) fileName = probe.fileName;
        if (probe.contentType) contentType = probe.contentType;
        if (probe.totalBytes) totalBytes = probe.totalBytes;
      } catch {
        // fallback to URL/filename heuristics
      }
    }

    const category = guessCategory(fileName, url, contentType);
    if (category === "videos" && !/\.[a-z0-9]{2,5}$/i.test(fileName)) {
      fileName = `${fileName}.mp4`;
    } else if (category === "audio" && !/\.[a-z0-9]{2,5}$/i.test(fileName)) {
      fileName = `${fileName}.mp3`;
    }
    fileName = sanitizeFileName(fileName);

    const pending: PendingDownload = {
      id: crypto.randomUUID(),
      url,
      fileName,
      category,
      segments: segCount || settings.defaultSegments,
      totalBytes,
    };
    if (!settings.askBeforeSave) {
      confirmSaveDownload(pending, pending.category, settings.defaultDownloadFolder);
      return;
    }
    setPendingSave(pending);
  };

  const handleAddTorrentFile = (fileName: string, bytes: number[]) => {
    const cleanName = sanitizeFileName(fileName.replace(/\.torrent$/i, ""));
    const pending: PendingDownload = {
      id: crypto.randomUUID(),
      url: fileName,
      fileName: cleanName,
      category: "archives",
      segments: settings.defaultSegments,
      totalBytes: 0,
      torrentBytes: bytes,
    };
    if (!settings.askBeforeSave) {
      confirmSaveDownload(pending, pending.category, settings.defaultDownloadFolder);
      return;
    }
    setPendingSave(pending);
  };

  const markItemFailed = (id: string, error: string) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id
          ? {
              ...i,
              status: "failed",
              speedBytesPerSec: 0,
              etaSeconds: null,
              virusDetail: error,
            }
          : i
      )
    );
  };

  const getTargetDirForItem = (item: DownloadItem): string => {
    if (item.filePath) {
      const idx = Math.max(item.filePath.lastIndexOf("\\"), item.filePath.lastIndexOf("/"));
      if (idx > 0) return item.filePath.slice(0, idx);
    }
    return settingsRef.current.defaultDownloadFolder;
  };

  const cancelDownloadInRust = async (id: string) => {
    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      invoke("cancel_download", { id }).catch(() => {});
    }
  };

  const confirmSaveDownload = async (
    pending: PendingDownload,
    category: DownloadCategory,
    targetDir: string
  ) => {
    setPendingSave(null);
    const safeName = sanitizeFileName(pending.fileName);
    const sep = targetDir.endsWith("\\") || targetDir.endsWith("/") ? "" : "\\";
    const newItem: DownloadItem = {
      id: pending.id,
      fileName: safeName,
      url: pending.url,
      filePath: `${targetDir}${sep}${safeName}`,
      category,
      totalBytes: pending.totalBytes,
      downloadedBytes: 0,
      speedBytesPerSec: 0,
      status: "downloading",
      etaSeconds: null,
      segments: Array.from({ length: pending.segments }, (_, idx) => ({
        id: idx,
        progress: 0,
        active: true,
      })),
    };
    setItems((prev) => [newItem, ...prev]);
    setSelectedId(pending.id);

    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      if (pending.torrentBytes) {
        invoke("start_torrent_file", {
          id: pending.id,
          bytes: pending.torrentBytes,
          targetDir,
        }).catch((err) => markItemFailed(pending.id, String(err)));
      } else {
        invoke("start_download", {
          id: pending.id,
          url: pending.url,
          segments: pending.segments,
          targetDir,
        }).catch((err) => markItemFailed(pending.id, String(err)));
      }
    } else {
      markItemFailed(pending.id, "Run swiftget.exe to download files to disk");
    }
  };

  const toggleItemPause = (item: DownloadItem, pause: boolean) => {
    if (item.status === "completed") return;
    if (pause) {
      cancelDownloadInRust(item.id);
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, status: "paused", speedBytesPerSec: 0 } : i
        )
      );
      return;
    }

    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: "downloading", virusDetail: undefined } : i))
    );
    if ("__TAURI_INTERNALS__" in window && item.url) {
      const targetDir = getTargetDirForItem(item);
      import("@tauri-apps/api/core").then(({ invoke }) => {
        invoke("start_download", {
          id: item.id,
          url: item.url,
          segments: item.segments.length || settingsRef.current.defaultSegments,
          targetDir,
        }).catch((err) => markItemFailed(item.id, String(err)));
      });
    } else if (!("__TAURI_INTERNALS__" in window)) {
      markItemFailed(item.id, "Run swiftget.exe to download files to disk");
    }
  };

  const toggleSelectedPause = (pause: boolean) => {
    if (!selectedItem) return;
    toggleItemPause(selectedItem, pause);
  };

  const deleteSelected = () => {
    if (!selectedItem) return;
    cancelDownloadInRust(selectedItem.id);
    setItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
  };

  const openFileItem = async (item: DownloadItem) => {
    if ("__TAURI_INTERNALS__" in window && item.filePath) {
      const { invoke } = await import("@tauri-apps/api/core");
      invoke("open_file", { filePath: item.filePath }).catch(console.error);
    }
  };

  const openFolderItem = async (item: DownloadItem) => {
    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      invoke("open_folder", { filePath: item.filePath ?? "" }).catch(console.error);
    }
  };

  const restartItem = (item: DownloadItem) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id
          ? {
              ...i,
              downloadedBytes: 0,
              speedBytesPerSec: 0,
              status: "downloading",
              virusDetail: undefined,
              segments: i.segments.map((s) => ({ ...s, progress: 0, active: true })),
            }
          : i
      )
    );
    if ("__TAURI_INTERNALS__" in window && item.url) {
      const targetDir = getTargetDirForItem(item);
      import("@tauri-apps/api/core").then(({ invoke }) => {
        invoke("start_download", {
          id: item.id,
          url: item.url,
          segments: item.segments.length || settingsRef.current.defaultSegments,
          targetDir,
        }).catch((err) => markItemFailed(item.id, String(err)));
      });
    } else if (!("__TAURI_INTERNALS__" in window)) {
      markItemFailed(item.id, "Run swiftget.exe to download files to disk");
    }
  };

  const showChecksumModal = async (item: DownloadItem) => {
    if ("__TAURI_INTERNALS__" in window && item.filePath) {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const hash = await invoke<string>("get_file_checksum", { filePath: item.filePath });
        setChecksumInfo({ fileName: item.fileName, sha256: hash });
        return;
      } catch (err) {
        setChecksumInfo({ fileName: item.fileName, sha256: String(err) });
        return;
      }
    }
    setChecksumInfo({
      fileName: item.fileName,
      sha256: "Run in SwiftGet .exe on a completed local file to compute SHA-256.",
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedItem) return;
      if (e.key === "Delete") {
        setItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
      } else if (e.ctrlKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        openFileItem(selectedItem);
      } else if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        openFolderItem(selectedItem);
      } else if (e.ctrlKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        toggleSelectedPause(false);
      } else if (e.ctrlKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        toggleSelectedPause(true);
      } else if (e.ctrlKey && e.key.toLowerCase() === "i") {
        e.preventDefault();
        setPropertiesItem(selectedItem);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedItem]);

  useEffect(() => {
    if ("__TAURI_INTERNALS__" in window) return;
    let lastChecked = "";
    const checkWebClipboard = async () => {
      if (!settingsRef.current.autoCatchClipboard) return;
      try {
        const text = (await navigator.clipboard?.readText())?.trim() || "";
        if (!text || text === lastChecked) return;
        lastChecked = text;
        if (isDownloadableClipboardUrl(text)) {
          setClipboardUrl(text);
        }
      } catch {
        // clipboard permission not granted in browser preview
      }
    };
    window.addEventListener("focus", checkWebClipboard);
    return () => window.removeEventListener("focus", checkWebClipboard);
  }, []);

  useLayoutEffect(() => {
    const updatePill = () => {
      const aside = sidebarRef.current;
      const btn = navRefs.current[filter];
      if (!aside || !btn) {
        setPillStyle((prev) => ({ ...prev, opacity: 0 }));
        return;
      }
      const asideRect = aside.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const isCompact = filter === "completed" || filter === "failed";
      setPillStyle({
        top: btnRect.top - asideRect.top - (isCompact ? 3 : 0),
        left: btnRect.left - asideRect.left - (isCompact ? 8 : 0),
        width: btnRect.width + (isCompact ? 16 : 0),
        height: btnRect.height + (isCompact ? 6 : 0),
        opacity: 1,
      });
    };
    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [filter, items.length]);

  const scanFileVirus = async (item: DownloadItem) => {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, virusStatus: "scanning" } : i))
    );
    if ("__TAURI_INTERNALS__" in window && item.filePath) {
      const { invoke } = await import("@tauri-apps/api/core");
      const res = await invoke<{ status: "clean" | "infected" | "error"; detail: string }>(
        "scan_file_virus",
        { filePath: item.filePath }
      );
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, virusStatus: res.status, virusDetail: res.detail }
            : i
        )
      );
      return;
    }
    setTimeout(() => {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id
            ? { ...i, virusStatus: "clean", virusDetail: "No threats found." }
            : i
        )
      );
    }, 600);
  };

  const handleSwitchDriveConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lowDiskPrompt) return;
    const { id, url, segments } = lowDiskPrompt;
    setLowDiskPrompt(null);
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: "downloading" } : i))
    );
    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      invoke("start_download", {
        id,
        url,
        segments,
        targetDir: switchFolder,
      }).catch(console.error);
    }
  };

  const handleWindowAction = async (action: "minimize" | "maximize" | "close") => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (action === "minimize") await win.minimize();
    if (action === "maximize") await win.toggleMaximize();
    if (action === "close") await win.close();
  };

  return (
    <div className="bg-[var(--neu-canvas)] min-h-[100dvh] h-[100dvh] w-screen overflow-hidden flex font-sans text-[var(--neu-text)] select-none transition-colors duration-200">
      {/* Left Sidebar */}
      <aside
        ref={sidebarRef}
        className="relative w-56 shrink-0 border-r border-[var(--neu-divider)] bg-[var(--neu-sidebar)] px-4 py-5 flex flex-col justify-between transition-colors duration-200"
      >
        {/* Sliding Carved-Hole Selection Pill */}
        <div
          aria-hidden="true"
          className="neu-inset rounded-full pointer-events-none absolute z-0"
          style={{
            top: 0,
            left: 0,
            width: pillStyle.width,
            height: pillStyle.height,
            opacity: pillStyle.opacity,
            transform: `translate3d(${pillStyle.left}px, ${pillStyle.top}px, 0)`,
            transition:
              "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease",
          }}
        />
        <div className="relative z-10 space-y-5">
          {/* Brand */}
          <div data-tauri-drag-region className="flex items-center gap-3 px-1">
            <img src={swiftgetLogo} alt="SwiftGet" className="w-10 h-10 rounded-xl shadow-md" />
            <span className="text-xl font-bold tracking-tight text-[var(--neu-text)]">SwiftGet</span>
          </div>

          {/* Status Nav */}
          <div className="space-y-1.5 text-[13px]">
            <button
              ref={(el) => { navRefs.current.all = el; }}
              onClick={() => setFilter("all")}
              className={`nav-item-pill w-full text-left px-3 py-1.5 rounded-full font-medium flex items-center justify-between focus:outline-none ${
                filter === "all" ? "text-[var(--neu-text)] font-semibold" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Download className="w-3.5 h-3.5" style={{ color: "var(--icon-blue)" }} />
                <span>All Downloads</span>
              </span>
              {filter === "all" && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--icon-blue)" }} />}
            </button>

            <button
              ref={(el) => { navRefs.current.downloading = el; }}
              onClick={() => setFilter("downloading")}
              className={`nav-item-pill w-full text-left px-3 py-1.5 rounded-full font-medium flex items-center justify-between focus:outline-none ${
                filter === "downloading" ? "text-[var(--neu-text)] font-semibold" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5" style={{ color: "var(--icon-amber)" }} />
                <span>Active ({activeCount})</span>
              </span>
              {filter === "downloading" && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--icon-amber)" }} />}
            </button>

            <button
              ref={(el) => { navRefs.current.queued = el; }}
              onClick={() => setFilter("queued")}
              className={`nav-item-pill w-full text-left px-3 py-1.5 rounded-full font-medium flex items-center justify-between focus:outline-none ${
                filter === "queued" ? "text-[var(--neu-text)] font-semibold" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" style={{ color: "var(--icon-orange)" }} />
                <span>Queued ({queuedCount})</span>
              </span>
              {filter === "queued" && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--icon-orange)" }} />}
            </button>

            <div className="flex items-center gap-3 px-3 py-1">
              <button
                ref={(el) => { navRefs.current.completed = el; }}
                onClick={() => setFilter("completed")}
                className={`nav-item-pill font-medium flex items-center gap-1.5 focus:outline-none ${
                  filter === "completed" ? "font-semibold text-[var(--neu-text)]" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "var(--icon-teal)" }} />
                <span>Completed</span>
              </button>
              <button
                ref={(el) => { navRefs.current.failed = el; }}
                onClick={() => setFilter("failed")}
                className={`nav-item-pill font-medium flex items-center gap-1.5 focus:outline-none ${
                  filter === "failed" ? "font-semibold text-[var(--neu-text)]" : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5" style={{ color: "var(--icon-red)" }} />
                <span>Failed</span>
              </button>
            </div>
          </div>

          {/* Categories */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--neu-divider)] text-[13px]">
            <div className="px-3 pb-1 text-[11px] uppercase tracking-wider text-[var(--neu-text-muted)] font-bold flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5" style={{ color: "var(--icon-amber)" }} />
              <span>CATEGORIES</span>
            </div>
            {[
              { key: "videos", label: "Videos", icon: Film, color: "var(--icon-red)" },
              { key: "audio", label: "Audio", icon: Music, color: "var(--icon-amber)" },
              { key: "documents", label: "Documents", icon: FileText, color: "var(--icon-blue)" },
              { key: "programs", label: "Programs", icon: Cpu, color: "var(--icon-bronze)" },
              { key: "archives", label: "Archives", icon: Archive, color: "var(--icon-teal)" },
            ].map(({ key, label, icon: Icon, color }) => (
              <button
                key={key}
                ref={(el) => { navRefs.current[key] = el; }}
                onClick={() => setFilter(key)}
                className={`nav-item-pill w-full text-left px-3 py-1.5 rounded-full flex items-center justify-between focus:outline-none ${
                  filter === key
                    ? "font-semibold text-[var(--neu-text)]"
                    : "text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color }} />
                  <span>{label}</span>
                </span>
                {filter === key && (
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Settings Nav + Reactive Mini Mascot */}
        <div className="relative z-10 space-y-3">
          <button
            ref={(el) => { navRefs.current.settings = el; }}
            type="button"
            onClick={() => setFilter("settings")}
            className={`nav-item-pill w-full px-3 py-1.5 rounded-full text-[13px] flex items-center justify-between focus:outline-none ${
              filter === "settings"
                ? "font-semibold text-[var(--neu-text)]"
                : "font-medium text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
            }`}
          >
            <span className="flex items-center gap-2">
              {filter === "settings" && <span className="w-2 h-2 rounded-full bg-[#E09F3E]" />}
              <span>Settings</span>
            </span>
            <SettingsIcon className="w-4 h-4 shrink-0" />
          </button>

          <Mascot mood={mascotMood} speedLabel={`${primarySpeedMb.toFixed(1)} MB/s`} />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
        {/* Custom Title Bar */}
        <div
          data-tauri-drag-region
          className="h-9 px-4 flex items-center justify-end gap-2 border-b border-[var(--neu-divider)]"
        >
          <button
            type="button"
            onClick={() => {
              const nextTheme = theme === "dark" ? "light" : "dark";
              saveSettings({ ...settings, theme: nextTheme });
            }}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="p-1.5 rounded-lg hover:bg-[var(--neu-divider)] text-[var(--neu-text-muted)] hover:text-[var(--neu-text)] transition"
          >
            {theme === "dark" ? <Sun className="w-3.5 h-3.5 text-[#E09F3E]" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => handleWindowAction("minimize")}
            className="p-1.5 rounded-lg hover:bg-[var(--neu-divider)] text-[var(--neu-text-muted)] hover:text-[var(--neu-text)] transition"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleWindowAction("maximize")}
            className="p-1.5 rounded-lg hover:bg-[var(--neu-divider)] text-[var(--neu-text-muted)] hover:text-[var(--neu-text)] transition"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={() => handleWindowAction("close")}
            className="p-1.5 rounded-lg hover:bg-[#9E2A2B] text-[var(--neu-text-muted)] hover:text-[#FFF3B0] transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {filter === "settings" ? (
          <SettingsView
            settings={settings}
            onSave={saveSettings}
            onReset={resetSettings}
            onThemePreview={(nextTheme) => setTheme(nextTheme)}
          />
        ) : (
          <>
        {/* Command Toolbar */}
        <div className="px-5 py-3 flex items-center justify-between gap-2 flex-nowrap">
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setModalOpen(true)}
              className="neu-btn-primary flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition hover:brightness-105 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add URL
            </button>
            <button
              onClick={() => toggleSelectedPause(false)}
              className="neu-raised-sm flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--neu-text)] transition whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-[#335C67]" /> Resume
            </button>
            <button
              onClick={() => toggleSelectedPause(true)}
              className="neu-raised-sm flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--neu-text)] transition whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5 text-[#E09F3E]" /> Pause
            </button>
            <button
              onClick={deleteSelected}
              className="neu-raised-sm flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[var(--neu-text)] hover:text-[#9E2A2B] transition whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#9E2A2B]" /> Delete
            </button>

            <button
              onClick={() => setTurboMode((v) => !v)}
              className="flex items-center gap-1.5 ml-1 text-xs font-medium text-[var(--neu-text)] whitespace-nowrap"
            >
              <span>Turbo Mode</span>
              <span
                className="w-10 h-5 rounded-full inline-flex items-center px-0.5 transition shadow-inner border border-[var(--neu-divider)]"
                style={{ backgroundColor: turboMode ? "#E09F3E" : "var(--neu-track-off)" }}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-[#FFFDF7] shadow transition-transform ${
                    turboMode ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Search */}
          <div className="relative w-44 lg:w-52 shrink">
            <Search className="w-3.5 h-3.5 text-[var(--neu-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search downloads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="neu-inset w-full rounded-xl pl-8 pr-3 py-1.5 text-xs text-[var(--neu-text)] placeholder:text-[var(--neu-text-muted)] focus:outline-none"
            />
          </div>
        </div>

        {/* Main Download List */}
        <div className="px-5 pb-1.5 text-xs font-semibold text-[var(--neu-text-muted)]">
          Main Download List
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-5 space-y-2.5 pb-1">
          {filteredItems.length === 0 ? (
            filter === "failed" ? (
              <div className="neu-raised rounded-[14px] px-6 py-10 flex items-center justify-center text-center">
                <span className="text-sm font-semibold text-[var(--neu-text-muted)]">
                  Nothing is here
                </span>
              </div>
            ) : (
              <div className="neu-raised rounded-[14px] px-6 py-8 flex flex-col items-center justify-center text-center gap-2.5">
                <div className="neu-inset w-11 h-11 rounded-[14px] flex items-center justify-center text-[#335C67]">
                  <FolderDown className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-[var(--neu-text)]">
                  No active downloads on this device
                </div>
                <p className="text-xs text-[var(--neu-text-muted)] max-w-sm leading-relaxed">
                  Add a URL directly or start any download in Chrome, Edge, or Brave to sync it here.
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="neu-btn-primary mt-1 flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add URL
                </button>
              </div>
            )
          ) : (
            filteredItems.map((item) => {
            const pct =
              item.status === "completed"
                ? 100
                : item.totalBytes > 1
                  ? Math.min(100, Math.max(0, Math.floor((item.downloadedBytes / item.totalBytes) * 100)))
                  : 0;
            const isSelected = selectedItem?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSelectedId(item.id);
                  setContextMenu({ x: e.clientX, y: e.clientY, item });
                }}
                className={`rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                  isSelected ? "neu-card-selected" : "neu-raised-sm hover:brightness-[1.01]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <FileTypeIcon
                    category={item.category}
                    fileName={item.fileName}
                    size={26}
                    className="w-7 h-7 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[13px] font-semibold">
                      <span className="truncate">{item.fileName}</span>
                      <span className="font-mono-num text-xs font-normal text-[var(--neu-text-muted)] shrink-0">
                        | {item.totalBytes > 1
                          ? `${formatBytes(item.downloadedBytes)} / ${formatBytes(item.totalBytes)}`
                          : formatBytes(item.downloadedBytes)}
                      </span>
                    </div>
                    {/* Inset Neumorphic Progress Track */}
                    <div className="mt-1.5 h-2.5 w-full max-w-md rounded-full neu-inset overflow-hidden relative">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: item.status === "completed" ? "#335C67" : "#E09F3E",
                        }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-[var(--neu-text)]">
                        {pct}%
                      </span>
                    </div>
                  </div>
                </div>

                {item.status === "completed" ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        scanFileVirus(item);
                      }}
                      title={item.virusDetail || "Scan file with Windows Defender"}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 transition ${
                        item.virusStatus === "infected"
                          ? "bg-[#9E2A2B] text-[#FFF3B0]"
                          : item.virusStatus === "clean"
                            ? "bg-[#335C67] text-[#FFF3B0]"
                            : "neu-raised-sm text-[var(--neu-text)]"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {item.virusStatus === "scanning"
                        ? "Scanning..."
                        : item.virusStatus === "clean"
                          ? "Clean"
                          : item.virusStatus === "infected"
                            ? "Threat!"
                            : "Scan"}
                    </button>
                    <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#335C67] text-[#FFF3B0]">
                      Done
                    </span>
                    <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#335C67] text-[#FFF3B0]">
                      Completed
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 shrink-0">
                    {item.status === "downloading" && (
                      <span className="font-mono-num text-xs font-medium text-[var(--neu-text-muted)]">
                        {(item.speedBytesPerSec / 1_000_000).toFixed(1)} MB/s | {item.etaSeconds}s
                      </span>
                    )}
                    {item.status === "failed" && item.virusDetail && (
                      <span
                        title={item.virusDetail}
                        className="text-[11px] font-medium text-[#9E2A2B] max-w-[200px] truncate"
                      >
                        {item.virusDetail}
                      </span>
                    )}
                    <span
                      title={item.status === "failed" ? item.virusDetail : undefined}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize ${
                        item.status === "queued"
                          ? "bg-[#E09F3E] text-[#540B0E]"
                          : item.status === "paused"
                            ? "bg-[#9E2A2B]/20 text-[#9E2A2B]"
                            : item.status === "failed"
                              ? "bg-[#9E2A2B] text-[#FFF3B0]"
                              : "bg-[#335C67] text-[#FFF3B0]"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                )}
              </div>
            );
          })
          )}
        </div>

        {/* Bottom Inspector */}
        <div className="px-5 pb-6 pt-1 mb-[5vh] grid grid-cols-1 md:grid-cols-2 gap-4 h-40 shrink-0">
          <div className="neu-raised rounded-2xl p-4 flex flex-col justify-between">
            <div className="text-xs font-semibold text-[var(--neu-text)] mb-2">
              Segment Connections ({selectedItem?.segments.filter((s) => s.active).length ?? 0} Active)
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 overflow-y-auto">
              {(selectedItem?.segments ?? []).slice(0, 6).map((seg, idx) => (
                <div key={seg.id} className="h-3 rounded-full neu-inset overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${seg.progress}%`,
                      backgroundColor: idx % 2 === 0 ? "#E09F3E" : "#335C67",
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="neu-raised rounded-2xl p-4">
            <ThroughputChart
              points={[6, 15, 19, 17, 25, 39, 32, 30, 18]}
              secondaryPoints={[4, 10, 14, 18, 22, 27, 34, 38, 20]}
              peakLabel="50 MB/s"
            />
          </div>
        </div>
          </>
        )}
      </main>

      <AddUrlModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAdd={handleAddUrl}
        onAddTorrentFile={handleAddTorrentFile}
      />

      <SaveLocationModal
        pending={pendingSave}
        folders={defaultFolders}
        onCancel={() => setPendingSave(null)}
        onConfirm={confirmSaveDownload}
      />

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          item={contextMenu.item}
          onClose={() => setContextMenu(null)}
          onOpen={openFileItem}
          onOpenFolder={openFolderItem}
          onResume={(it) => {
            setSelectedId(it.id);
            toggleItemPause(it, false);
          }}
          onPause={(it) => {
            setSelectedId(it.id);
            toggleItemPause(it, true);
          }}
          onDelete={(it) => {
            cancelDownloadInRust(it.id);
            setItems((prev) => prev.filter((i) => i.id !== it.id));
          }}
          onRestart={restartItem}
          onMoveCategory={(it, category) =>
            setItems((prev) => prev.map((i) => (i.id === it.id ? { ...i, category } : i)))
          }
          onCopyUrl={(it) => navigator.clipboard?.writeText(it.url)}
          onCopyPath={(it) => navigator.clipboard?.writeText(it.filePath || it.fileName)}
          onScanVirus={scanFileVirus}
          onChecksum={showChecksumModal}
          onProperties={(it) => setPropertiesItem(it)}
        />
      )}

      {checksumInfo && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-[#12161B]/35 backdrop-blur-xs p-4">
          <div className="neu-shell w-full max-w-md rounded-2xl p-5 text-[var(--neu-text)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">SHA-256 Checksum</h3>
              <button
                type="button"
                onClick={() => setChecksumInfo(null)}
                className="neu-raised-sm p-1 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-xs font-semibold truncate">{checksumInfo.fileName}</div>
            <div className="neu-inset rounded-xl p-3 font-mono-num text-[11px] break-all select-all">
              {checksumInfo.sha256}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(checksumInfo.sha256)}
                className="neu-raised-sm px-3 py-1.5 rounded-xl text-xs font-semibold"
              >
                Copy Hash
              </button>
              <button
                type="button"
                onClick={() => setChecksumInfo(null)}
                className="neu-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {propertiesItem && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-[#12161B]/35 backdrop-blur-xs p-4">
          <div className="neu-shell w-full max-w-md rounded-2xl p-5 text-[var(--neu-text)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Download Properties</h3>
              <button
                type="button"
                onClick={() => setPropertiesItem(null)}
                className="neu-raised-sm p-1 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div><span className="text-[var(--neu-text-muted)]">File:</span> <strong>{propertiesItem.fileName}</strong></div>
              <div className="break-all"><span className="text-[var(--neu-text-muted)]">URL:</span> <span className="font-mono-num">{propertiesItem.url}</span></div>
              {propertiesItem.filePath && (
                <div className="break-all"><span className="text-[var(--neu-text-muted)]">Saved to:</span> <span className="font-mono-num">{propertiesItem.filePath}</span></div>
              )}
              <div><span className="text-[var(--neu-text-muted)]">Size:</span> <span className="font-mono-num">{formatBytes(propertiesItem.downloadedBytes)} / {formatBytes(propertiesItem.totalBytes)}</span></div>
              <div><span className="text-[var(--neu-text-muted)]">Category:</span> <span className="capitalize">{propertiesItem.category}</span></div>
              <div><span className="text-[var(--neu-text-muted)]">Status:</span> <span className="capitalize">{propertiesItem.status}</span></div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPropertiesItem(null)}
                className="neu-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {clipboardUrl && (
        <div className="fixed bottom-5 right-5 z-[250] neu-shell rounded-2xl p-4 max-w-sm space-y-2.5 border border-[#E09F3E]">
          <div className="text-xs font-bold text-[var(--neu-text)]">
            Download Link Detected
          </div>
          <div className="font-mono-num text-[11px] text-[var(--neu-text-muted)] truncate">
            {clipboardUrl}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClipboardUrl(null)}
              className="neu-raised-sm px-3 py-1 rounded-xl text-xs font-semibold"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => {
                const url = clipboardUrl;
                setClipboardUrl(null);
                handleAddUrl(url, settings.defaultSegments);
              }}
              className="neu-btn-primary px-3 py-1 rounded-xl text-xs font-semibold"
            >
              Download Now
            </button>
          </div>
        </div>
      )}

      {lowDiskPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#12161B]/40 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSwitchDriveConfirm}
            className="neu-shell w-full max-w-md rounded-2xl p-5 text-[var(--neu-text)] space-y-4"
          >
            <div className="flex items-center gap-2 text-base font-bold text-[#9E2A2B]">
              <HardDrive className="w-5 h-5" />
              Low Disk Space
            </div>
            <p className="text-xs text-[var(--neu-text-muted)]">
              Not enough space in <strong>{lowDiskPrompt.currentFolder}</strong> for{" "}
              <strong>{lowDiskPrompt.fileName}</strong> ({formatBytes(lowDiskPrompt.neededBytes)} needed,{" "}
              {formatBytes(lowDiskPrompt.availableBytes)} free). Choose another drive or folder:
            </p>
            <input
              type="text"
              required
              value={switchFolder}
              onChange={(e) => setSwitchFolder(e.target.value)}
              className="neu-inset w-full rounded-xl px-3 py-2 text-xs text-[var(--neu-text)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLowDiskPrompt(null)}
                className="neu-raised-sm px-4 py-1.5 rounded-xl text-xs font-semibold"
              >
                Keep Paused
              </button>
              <button
                type="submit"
                className="neu-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold"
              >
                Switch &amp; Resume
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
