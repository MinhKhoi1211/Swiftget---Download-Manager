import React, { useEffect, useState } from "react";

export interface SwiftGetSettings {
  theme: "light" | "dark";
  defaultDownloadFolder: string;
  askBeforeSave: boolean;
  defaultSegments: number;
  maxConcurrentDownloads: number;
  speedLimitMbPerSec: number; // 0 = Unlimited
  autoCatchClipboard: boolean;
  syncBrowserDownloads: boolean;
  autoScanDefender: boolean;
  lowDiskAlert: boolean;
}

export const DEFAULT_SETTINGS: SwiftGetSettings = {
  theme: "light",
  defaultDownloadFolder: "C:\\Users\\Surface\\Downloads",
  askBeforeSave: true,
  defaultSegments: 8,
  maxConcurrentDownloads: 3,
  speedLimitMbPerSec: 0,
  autoCatchClipboard: true,
  syncBrowserDownloads: true,
  autoScanDefender: true,
  lowDiskAlert: true,
};

interface SettingsViewProps {
  settings: SwiftGetSettings;
  onSave: (next: SwiftGetSettings) => void;
  onReset: () => void;
  onThemePreview: (theme: "light" | "dark") => void;
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleSwitch: React.FC<{ checked: boolean; onChange: (next: boolean) => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className="w-11 h-6 rounded-full inline-flex items-center px-0.5 transition shadow-inner border border-[var(--neu-divider)] shrink-0 cursor-pointer"
    style={{ backgroundColor: checked ? "#E09F3E" : "var(--neu-track-off)" }}
  >
    <span
      className={`block w-4 h-4 rounded-full bg-[#FFFDF7] shadow transition-transform duration-200 ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

const ToggleRow: React.FC<ToggleRowProps> = ({ label, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-0.5">
    <span className="text-[13px] font-medium text-[var(--neu-text)]">{label}</span>
    <ToggleSwitch checked={checked} onChange={onChange} label={label} />
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSave,
  onReset,
  onThemePreview,
}) => {
  const [draft, setDraft] = useState<SwiftGetSettings>(settings);
  const [speedFocused, setSpeedFocused] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleBrowseFolder = async () => {
    if ("__TAURI_INTERNALS__" in window) {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const picked = await invoke<string | null>("pick_save_folder");
        if (picked) {
          setDraft((prev) => ({ ...prev, defaultDownloadFolder: picked }));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSave = () => {
    onSave(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleReset = () => {
    onReset();
    setSavedNotice(false);
  };

  const segmentPct = ((draft.defaultSegments - 1) / 15) * 100;

  return (
    <div className="flex-1 min-h-0 flex flex-col px-7 py-5 overflow-y-auto">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--neu-text)]">Settings</h1>
        {savedNotice && (
          <span className="neu-pill px-3.5 py-1 text-xs font-semibold text-[#335C67]">
            Settings saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Card 1: General & Appearance */}
          <section className="neu-raised rounded-[18px] p-6 space-y-5">
            <h2 className="text-base font-bold text-[var(--neu-text)]">
              General &amp; Appearance
            </h2>

            {/* Theme Segmented Pill */}
            <div className="flex items-center justify-between gap-4">
              <span className="text-[13px] font-medium text-[var(--neu-text)]">Theme</span>
              <div className="neu-inset rounded-full p-1 inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, theme: "light" }));
                    onThemePreview("light");
                  }}
                  className={`px-5 py-1 rounded-full text-xs transition ${
                    draft.theme === "light"
                      ? "neu-raised-sm font-semibold text-[var(--neu-text)]"
                      : "font-medium text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, theme: "dark" }));
                    onThemePreview("dark");
                  }}
                  className={`px-5 py-1 rounded-full text-xs transition ${
                    draft.theme === "dark"
                      ? "neu-raised-sm font-semibold text-[var(--neu-text)]"
                      : "font-medium text-[var(--neu-text-muted)] hover:text-[var(--neu-text)]"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>

            {/* Default Download Folder */}
            <div className="space-y-2">
              <label className="block text-[13px] font-medium text-[var(--neu-text)]">
                Default Download Folder
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={draft.defaultDownloadFolder}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, defaultDownloadFolder: e.target.value }))
                  }
                  className="neu-inset flex-1 min-w-0 rounded-xl px-3.5 py-2 text-xs font-mono-num text-[var(--neu-text)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleBrowseFolder}
                  className="neu-raised-sm px-4 py-2 rounded-xl text-xs font-semibold text-[var(--neu-text)] hover:opacity-90 transition shrink-0"
                >
                  Browse...
                </button>
              </div>
            </div>

            {/* Ask where to save */}
            <ToggleRow
              label="Ask where to save before download"
              checked={draft.askBeforeSave}
              onChange={(val) => setDraft((prev) => ({ ...prev, askBeforeSave: val }))}
            />
          </section>

          {/* Card 3: Browser & Safety */}
          <section className="neu-raised rounded-[18px] p-6 space-y-4">
            <h2 className="text-base font-bold text-[var(--neu-text)]">
              Browser &amp; Safety
            </h2>
            <div className="space-y-3.5">
              <ToggleRow
                label="Auto-Catch Clipboard URLs"
                checked={draft.autoCatchClipboard}
                onChange={(val) => setDraft((prev) => ({ ...prev, autoCatchClipboard: val }))}
              />
              <ToggleRow
                label="Sync Chrome / Edge / Brave Downloads"
                checked={draft.syncBrowserDownloads}
                onChange={(val) => setDraft((prev) => ({ ...prev, syncBrowserDownloads: val }))}
              />
              <ToggleRow
                label="Auto-Scan with Windows Defender"
                checked={draft.autoScanDefender}
                onChange={(val) => setDraft((prev) => ({ ...prev, autoScanDefender: val }))}
              />
              <ToggleRow
                label="Low Disk Space Alert"
                checked={draft.lowDiskAlert}
                onChange={(val) => setDraft((prev) => ({ ...prev, lowDiskAlert: val }))}
              />
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Card 2: Download Engine */}
          <section className="neu-raised rounded-[18px] p-6 space-y-5">
            <h2 className="text-base font-bold text-[var(--neu-text)]">
              Download Engine
            </h2>

            {/* Parallel Segments */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-medium text-[var(--neu-text)]">Parallel Segments</span>
                <span className="font-bold text-[#9E2A2B]">
                  {draft.defaultSegments} {draft.defaultSegments === 1 ? "connection" : "connections"}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={16}
                value={draft.defaultSegments}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, defaultSegments: Number(e.target.value) }))
                }
                aria-label="Parallel Segments"
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-[#335C67]"
                style={{
                  background: `linear-gradient(to right, #E09F3E 0%, #E09F3E ${segmentPct}%, #335C67 ${segmentPct}%, #335C67 100%)`,
                }}
              />
            </div>

            {/* Max Concurrent Downloads */}
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="max-concurrent-downloads"
                className="text-[13px] font-medium text-[var(--neu-text)]"
              >
                Max Concurrent Downloads
              </label>
              <input
                id="max-concurrent-downloads"
                type="number"
                min={1}
                max={16}
                value={draft.maxConcurrentDownloads}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(16, Number(e.target.value) || 1));
                  setDraft((prev) => ({ ...prev, maxConcurrentDownloads: n }));
                }}
                className="neu-inset w-16 rounded-xl py-1.5 px-2 text-center text-xs font-semibold font-mono-num text-[var(--neu-text)] focus:outline-none"
              />
            </div>

            {/* Speed Limit */}
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="speed-limit-mb"
                className="text-[13px] font-medium text-[var(--neu-text)]"
              >
                Speed Limit
              </label>
              <div className="neu-inset rounded-xl px-3 py-1.5 flex items-center gap-2">
                <input
                  id="speed-limit-mb"
                  type="text"
                  inputMode="numeric"
                  value={
                    speedFocused
                      ? draft.speedLimitMbPerSec === 0
                        ? ""
                        : String(draft.speedLimitMbPerSec)
                      : draft.speedLimitMbPerSec === 0
                        ? "Unlimited"
                        : String(draft.speedLimitMbPerSec)
                  }
                  placeholder="0"
                  onFocus={() => setSpeedFocused(true)}
                  onBlur={() => setSpeedFocused(false)}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setDraft((prev) => ({
                      ...prev,
                      speedLimitMbPerSec: raw === "" ? 0 : Number(raw),
                    }));
                  }}
                  className="w-20 bg-transparent text-right text-xs font-medium font-mono-num text-[var(--neu-text)] focus:outline-none"
                />
                <span className="text-xs font-medium text-[var(--neu-text-muted)]">MB/s</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom-Right Actions */}
      <div className="mt-auto pt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleReset}
          className="neu-raised-sm px-5 py-2 rounded-xl text-xs font-semibold text-[var(--neu-text)] hover:opacity-90 transition"
        >
          Reset Defaults
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="neu-btn-primary px-6 py-2 rounded-xl text-xs font-semibold transition hover:brightness-105"
        >
          Save Settings
        </button>
      </div>
    </div>
  );
};
