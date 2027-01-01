import type { Video } from "../../components/video/video.types.ts";
import type { Decision } from "../review/review.types.ts";
import type { DeepDive, SaveState } from "../session/session.types.ts";

export interface AiState {
  status: "idle" | "loading" | "success" | "error";
  error: string;
  pendingQuestion: string;
}

export interface DetailSwipe {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  startedAt: number;
  selectionTarget: Element | null;
  initialSelection: string;
  initialInputSelection: string | null;
  lock: "pending" | "horizontal" | "vertical" | "selection";
}

export interface DetailDialogProps {
  video: Video;
  tab: string;
  setTab: (tab: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  savedDeepDives: DeepDive[];
  onDeepDiveSaved: (entry: DeepDive) => void;
  saveState: SaveState;
  geminiAvailable: boolean;
  geminiConfigured: boolean;
  onOpenApiKeys: (reason?: string) => void;
  onQuotaReached: () => void;
  onAnnounce: (message: string) => void;
  onClose: () => void;
  onSwipeDecision: (decision: Decision) => void;
  isDeciding: boolean;
  reducedMotion: boolean | null;
}
