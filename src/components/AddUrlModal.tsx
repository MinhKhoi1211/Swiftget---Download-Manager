import React, { useState } from "react";
import { X, Link2, Layers, FileUp } from "lucide-react";

interface AddUrlModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (url: string, segments: number) => void;
  onAddTorrentFile?: (fileName: string, bytes: number[]) => void;
}

export const AddUrlModal: React.FC<AddUrlModalProps> = ({
  open,
  onClose,
  onAdd,
  onAddTorrentFile,
}) => {
  const [url, setUrl] = useState("");
  const [segments, setSegments] = useState(8);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    onAdd(trimmed, segments);
    setUrl("");
    onClose();
  };

  const handleTorrentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onAddTorrentFile) return;
    const buf = await file.arrayBuffer();
    onAddTorrentFile(file.name, Array.from(new Uint8Array(buf)));
    e.target.value = "";
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-[#12161B]/35 backdrop-blur-xs p-4">
      <form
        onSubmit={handleSubmit}
        className="neu-shell w-full max-w-md rounded-2xl p-5 text-[var(--neu-text)] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#9E2A2B]" />
            Add New Download
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="neu-raised-sm p-1.5 rounded-lg text-[var(--neu-text-muted)] hover:text-[var(--neu-text)] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--neu-text-muted)]">
            Download URL (HTTP / HTTPS / Magnet)
          </label>
          <input
            type="text"
            required
            autoFocus
            placeholder="https://example.com/file.zip or magnet:?xt=urn:btih:..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="neu-inset w-full rounded-xl px-3 py-2 text-sm text-[var(--neu-text)] placeholder:text-[var(--neu-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[#E09F3E]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--neu-text-muted)] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#335C67]" />
              Parallel Segments
            </span>
            <span className="font-bold text-[#9E2A2B]">{segments} connections</span>
          </label>
          <input
            type="range"
            min={1}
            max={16}
            value={segments}
            onChange={(e) => setSegments(Number(e.target.value))}
            className="w-full accent-[#9E2A2B]"
          />
        </div>

        <div className="flex items-center justify-between gap-2.5 pt-2">
          <label className="neu-raised-sm px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5">
            <FileUp className="w-3.5 h-3.5 text-[#335C67]" />
            Open .torrent
            <input
              type="file"
              accept=".torrent"
              onChange={handleTorrentFile}
              className="hidden"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="neu-raised-sm px-4 py-1.5 rounded-xl text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="neu-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold transition"
            >
              Start Download
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
