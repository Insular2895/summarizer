import type { Video } from "../../components/video/video.types.ts";
import type { Decision, ReviewPlaylist } from "../review/review.types.ts";

export type Section = "home" | "review" | "history";
export type DecisionSlot = Decision | null;
export type Notes = Record<string, string>;
export type SaveState = "local" | "saving" | "saved";
export type VisualMode = "auto" | "always" | "off";

export interface DeepDive {
  question: string;
  answer: string;
  excerpt?: string;
  model?: string;
  createdAt?: string;
  turn?: number;
}
export type DeepDives = Record<string, DeepDive[]>;

export interface Playlist extends ReviewPlaylist {
  id: string;
  total: number;
  failed?: number;
  nextRetryAt?: string | null;
  batchSize?: number;
  batchStart?: number | null;
  batchEnd?: number | null;
}

export interface SourceJob {
  id: string;
  status: string;
  url?: string;
  title?: string;
  kind?: string;
  total?: number;
  completed?: number;
  failed?: number;
  error?: string;
  message?: string;
  cards?: Video[];
  visualProcessing?: boolean;
  nextRetryAt?: string | null;
  batchSize?: number;
  currentBatch?: number;
  totalBatches?: number;
  batchStart?: number;
  batchEnd?: number;
  reviewSession?: { finalized?: boolean; decidedCount: number; noteCount: number; deepDiveVideoCount: number };
}

export interface HistoryEntry {
  id: string;
  jobId?: string;
  sourceTitle: string;
  finishedAt: string | null;
  videoCount: number;
  keptCount: number;
  discardedCount: number;
  failedCount: number;
  finalStatus: string;
  exportStatus: string;
  destination: string | null;
  decisions: { id: string; title?: string; url?: string; decision?: DecisionSlot }[];
  active?: boolean;
  lastDownloadedAt?: string;
  lastDownloadedFormat?: string;
}

export interface ApiKeyFlags {
  geminiSummary: boolean;
  geminiSummaryBackup: boolean;
  geminiDeepDive: boolean;
}
