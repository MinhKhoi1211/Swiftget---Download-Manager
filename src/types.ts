export type DownloadStatus = "downloading" | "paused" | "queued" | "completed" | "failed";

export type DownloadCategory = "videos" | "audio" | "documents" | "programs" | "archives";

export interface SegmentProgress {
  id: number;
  progress: number; // 0..100
  active: boolean;
}

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  filePath?: string;
  category: DownloadCategory;
  totalBytes: number;
  downloadedBytes: number;
  speedBytesPerSec: number;
  status: DownloadStatus;
  segments: SegmentProgress[];
  etaSeconds: number | null;
  virusStatus?: "idle" | "scanning" | "clean" | "infected" | "error";
  virusDetail?: string;
}
