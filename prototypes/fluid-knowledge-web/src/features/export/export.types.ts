import type { Video } from "../../components/video/video.types.ts";
import type { DecisionSlot, DeepDive } from "../session/session.types.ts";

export type ExportStatus = "idle" | "preparing" | "processing" | "success" | "error" | "cancelled" | "exporting";

export interface ExportEntry extends Video {
  decision: DecisionSlot;
  note: string;
  deepDives: DeepDive[];
}

export interface ExportOptions {
  playlistTitle: string;
  entries: ExportEntry[];
  receiptId: string;
  exportedAt: string;
}

export interface ExportState {
  status: ExportStatus;
  format: string | null;
  fileName: string;
  progress: number | null;
  message: string;
  retry?: (() => void) | null;
}

export interface ReceiptExportState {
  status: ExportStatus;
  format: string | null;
  message: string;
}
