import React, { useEffect, useState } from "react";
import {
  FileText,
  FolderOpen,
  Play,
  Pause,
  Trash2,
  RotateCcw,
  FolderInput,
  Copy,
  ShieldCheck,
  Hash,
  Info,
  ChevronRight,
} from "lucide-react";
import { DownloadCategory, DownloadItem } from "../types";

interface ContextMenuProps {
  x: number;
  y: number;
  item: DownloadItem;
  onClose: () => void;
  onOpen: (item: DownloadItem) => void;
  onOpenFolder: (item: DownloadItem) => void;
  onResume: (item: DownloadItem) => void;
  onPause: (item: DownloadItem) => void;
  onDelete: (item: DownloadItem) => void;
  onRestart: (item: DownloadItem) => void;
  onMoveCategory: (item: DownloadItem, category: DownloadCategory) => void;
  onCopyUrl: (item: DownloadItem) => void;
  onCopyPath: (item: DownloadItem) => void;
  onScanVirus: (item: DownloadItem) => void;
  onChecksum: (item: DownloadItem) => void;
  onProperties: (item: DownloadItem) => void;
}

const CATEGORIES: { key: DownloadCategory; label: string }[] = [
  { key: "videos", label: "Videos" },
  { key: "audio", label: "Audio" },
  { key: "documents", label: "Documents" },
  { key: "programs", label: "Programs" },
  { key: "archives", label: "Archives" },
];

export const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  item,
  onClose,
  onOpen,
  onOpenFolder,
  onResume,
  onPause,
  onDelete,
  onRestart,
  onMoveCategory,
  onCopyUrl,
  onCopyPath,
  onScanVirus,
  onChecksum,
  onProperties,
}) => {
  const [subMenu, setSubMenu] = useState<"category" | "copy" | null>(null);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const menuLeft = Math.min(x, window.innerWidth - 235);
  const menuTop = Math.min(y, window.innerHeight - 390);
  const canResume = item.status === "paused" || item.status === "queued" || item.status === "failed";
  const canPause = item.status === "downloading";

  const rowCls =
    "w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs text-[var(--neu-text)] hover:bg-[var(--neu-divider)] transition text-left";
  const disabledCls = "opacity-40 pointer-events-none";
  const kbdCls =
    "font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--neu-inset-bg)] text-[var(--neu-text-muted)]";

  return (
    <div
      style={{ left: menuLeft, top: menuTop }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[400] w-56 neu-shell rounded-[14px] p-1.5 space-y-0.5 border border-[var(--neu-border-default)]"
    >
      <button type="button" onClick={() => { onOpen(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><FileText className="w-3.5 h-3.5 text-[#335C67]" /> Open</span>
        <span className={kbdCls}>Ctrl+O</span>
      </button>

      <button type="button" onClick={() => { onOpenFolder(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><FolderOpen className="w-3.5 h-3.5 text-[#E09F3E]" /> Open Folder</span>
        <span className={kbdCls}>Ctrl+F</span>
      </button>

      <button
        type="button"
        disabled={!canResume}
        onClick={() => { onResume(item); onClose(); }}
        className={`${rowCls} ${!canResume ? disabledCls : ""}`}
      >
        <span className="flex items-center gap-2"><Play className="w-3.5 h-3.5 text-[#335C67]" /> Resume</span>
        <span className={kbdCls}>Ctrl+R</span>
      </button>

      <button
        type="button"
        disabled={!canPause}
        onClick={() => { onPause(item); onClose(); }}
        className={`${rowCls} ${!canPause ? disabledCls : ""}`}
      >
        <span className="flex items-center gap-2"><Pause className="w-3.5 h-3.5 text-[#9E2A2B]" /> Pause</span>
        <span className={kbdCls}>Ctrl+P</span>
      </button>

      <div className="my-1 border-t border-[var(--neu-divider)]" />

      <button type="button" onClick={() => { onDelete(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2 text-[#9E2A2B]"><Trash2 className="w-3.5 h-3.5" /> Delete</span>
        <span className={kbdCls}>Delete</span>
      </button>

      <button type="button" onClick={() => { onRestart(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><RotateCcw className="w-3.5 h-3.5 text-[#335C67]" /> Restart Download</span>
      </button>

      <div className="my-1 border-t border-[var(--neu-divider)]" />

      {/* Move To Category */}
      <div
        className="relative"
        onMouseEnter={() => setSubMenu("category")}
        onMouseLeave={() => setSubMenu(null)}
      >
        <button type="button" className={rowCls}>
          <span className="flex items-center gap-2"><FolderInput className="w-3.5 h-3.5 text-[#E09F3E]" /> Move To Category</span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--neu-text-muted)]" />
        </button>
        {subMenu === "category" && (
          <div className="absolute left-full top-0 ml-1 w-36 neu-shell rounded-[14px] p-1.5 border border-[var(--neu-border-default)]">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => { onMoveCategory(item, c.key); onClose(); }}
                className={rowCls}
              >
                <span>{c.label}</span>
                {item.category === c.key && <span className="w-1.5 h-1.5 rounded-full bg-[#E09F3E]" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Copy Submenu */}
      <div
        className="relative"
        onMouseEnter={() => setSubMenu("copy")}
        onMouseLeave={() => setSubMenu(null)}
      >
        <button type="button" className={rowCls}>
          <span className="flex items-center gap-2"><Copy className="w-3.5 h-3.5 text-[#335C67]" /> Copy</span>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--neu-text-muted)]" />
        </button>
        {subMenu === "copy" && (
          <div className="absolute left-full top-0 ml-1 w-36 neu-shell rounded-[14px] p-1.5 border border-[var(--neu-border-default)]">
            <button type="button" onClick={() => { onCopyUrl(item); onClose(); }} className={rowCls}>
              Copy URL
            </button>
            <button type="button" onClick={() => { onCopyPath(item); onClose(); }} className={rowCls}>
              Copy File Path
            </button>
          </div>
        )}
      </div>

      <div className="my-1 border-t border-[var(--neu-divider)]" />

      <button type="button" onClick={() => { onScanVirus(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-[#335C67]" /> Scan Virus</span>
      </button>

      <button type="button" onClick={() => { onChecksum(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><Hash className="w-3.5 h-3.5 text-[#E09F3E]" /> File Checksum</span>
      </button>

      <button type="button" onClick={() => { onProperties(item); onClose(); }} className={rowCls}>
        <span className="flex items-center gap-2"><Info className="w-3.5 h-3.5 text-[#335C67]" /> Show Properties</span>
        <span className={kbdCls}>Ctrl+I</span>
      </button>
    </div>
  );
};
