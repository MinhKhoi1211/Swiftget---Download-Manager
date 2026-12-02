import React, { useEffect, useState } from "react";
import { FolderOpen, Music, Film, FileText, Cpu, Archive, Check, X } from "lucide-react";
import { DownloadCategory } from "../types";

export interface DefaultFolders {
  downloads: string;
  music: string;
  videos: string;
  documents: string;
  desktop: string;
}

export interface PendingDownload {
  id: string;
  url: string;
  fileName: string;
  category: DownloadCategory;
  segments: number;
  totalBytes: number;
  torrentBytes?: number[];
}

interface SaveLocationModalProps {
  pending: PendingDownload | null;
  folders: DefaultFolders;
  onCancel: () => void;
  onConfirm: (pending: PendingDownload, category: DownloadCategory, targetDir: string) => void;
}

const CATEGORY_INFO: Record<
  DownloadCategory,
  { label: string; folderKey: keyof DefaultFolders; folderLabel: string }
> = {
  audio: { label: "Audio", folderKey: "music", folderLabel: "Default Music Folder" },
  videos: { label: "Videos", folderKey: "videos", folderLabel: "Default Videos Folder" },
  documents: { label: "Documents", folderKey: "documents", folderLabel: "Default Documents Folder" },
  programs: { label: "Programs", folderKey: "downloads", folderLabel: "Downloads Folder" },
  archives: { label: "Archives", folderKey: "downloads", folderLabel: "Downloads Folder" },
};

export const SaveLocationModal: React.FC<SaveLocationModalProps> = ({
  pending,
  folders,
  onCancel,
  onConfirm,
}) => {
  const [category, setCategory] = useState<DownloadCategory>("programs");
  const [targetDir, setTargetDir] = useState<string>(folders.downloads);

  useEffect(() => {
    if (!pending) return;
    setCategory(pending.category);
    const key = CATEGORY_INFO[pending.category].folderKey;
    setTargetDir(folders[key] || folders.downloads);
    // Only reset when a new pending download opens, not when folders resolves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.id]);

  if (!pending) return null;

  const catInfo = CATEGORY_INFO[category];
  const recommendedPath = folders[catInfo.folderKey] || folders.downloads;

  const handleBrowseExplorer = async () => {
    if ("__TAURI_INTERNALS__" in window) {
      const { invoke } = await import("@tauri-apps/api/core");
      const picked = await invoke<string | null>("pick_save_folder");
      if (picked) setTargetDir(picked);
    }
  };

  const handleCategoryChange = (nextCat: DownloadCategory) => {
    setCategory(nextCat);
    const nextKey = CATEGORY_INFO[nextCat].folderKey;
    setTargetDir(folders[nextKey] || folders.downloads);
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-[#12161B]/35 backdrop-blur-xs p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(pending, category, targetDir.trim() || folders.downloads);
        }}
        className="neu-shell w-full max-w-lg rounded-2xl p-5 text-[var(--neu-text)] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Choose Where to Save</h2>
          <button
            type="button"
            onClick={onCancel}
            className="neu-raised-sm p-1.5 rounded-lg text-[var(--neu-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="neu-inset rounded-xl p-3 space-y-1">
          <div className="text-xs font-semibold truncate">{pending.fileName}</div>
          <div className="text-[11px] text-[var(--neu-text-muted)]">
            Sorted automatically into <strong className="text-[#E09F3E]">{catInfo.label}</strong>
          </div>
        </div>

        {/* Category Selector */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-text-muted)]">
            Category
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "audio", label: "Audio", icon: Music },
                { key: "videos", label: "Videos", icon: Film },
                { key: "documents", label: "Documents", icon: FileText },
                { key: "programs", label: "Programs", icon: Cpu },
                { key: "archives", label: "Archives", icon: Archive },
              ] as const
            ).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleCategoryChange(key)}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  category === key ? "neu-inset text-[#E09F3E]" : "neu-raised-sm"
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Destination Quick Picks + File Explorer */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--neu-text-muted)]">
            Save Destination
          </div>

          <div className={`grid gap-2 ${recommendedPath !== folders.downloads ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
            <button
              type="button"
              onClick={() => setTargetDir(recommendedPath)}
              className={`p-2.5 rounded-xl text-left text-xs transition ${
                targetDir === recommendedPath ? "neu-card-selected" : "neu-raised-sm"
              }`}
            >
              <div className="font-semibold flex items-center justify-between">
                <span>{catInfo.folderLabel}</span>
                {targetDir === recommendedPath && <Check className="w-3.5 h-3.5 text-[#E09F3E]" />}
              </div>
              <div className="font-mono-num text-[10px] text-[var(--neu-text-muted)] truncate mt-0.5">
                {recommendedPath}
              </div>
            </button>

            {recommendedPath !== folders.downloads && (
              <button
                type="button"
                onClick={() => setTargetDir(folders.downloads)}
                className={`p-2.5 rounded-xl text-left text-xs transition ${
                  targetDir === folders.downloads ? "neu-card-selected" : "neu-raised-sm"
                }`}
              >
                <div className="font-semibold flex items-center justify-between">
                  <span>Downloads Folder</span>
                  {targetDir === folders.downloads && <Check className="w-3.5 h-3.5 text-[#E09F3E]" />}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--neu-text-muted)] truncate mt-0.5">
                  {folders.downloads}
                </div>
              </button>
            )}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={targetDir}
              onChange={(e) => setTargetDir(e.target.value)}
              className="neu-inset flex-1 rounded-xl px-3 py-2 font-mono-num text-xs text-[var(--neu-text)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleBrowseExplorer}
              className="neu-raised-sm px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#E09F3E]" />
              Browse...
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="neu-raised-sm px-4 py-1.5 rounded-xl text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="neu-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold"
          >
            Save &amp; Download
          </button>
        </div>
      </form>
    </div>
  );
};
