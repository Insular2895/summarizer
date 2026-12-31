import type { MotionValue, PanInfo } from "motion/react";
import type { Video } from "../../components/video/video.types.ts";

export type Decision = "keep" | "discard";

export interface ReviewPlaylist {
  name: string;
  title: string;
  sourceLabel: string;
  jobStatus: string;
  videos: Video[];
  visualProcessing?: boolean;
  currentBatch?: number | null;
  totalBatches?: number | null;
}

/** Le glissement est piloté par l'application : la fiche ouverte partage la même décision. */
export interface CardMotion {
  x: MotionValue<number>;
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  keepTintOpacity: MotionValue<number>;
  discardTintOpacity: MotionValue<number>;
  reducedMotion: boolean | null;
}

export interface ReviewMemoryState {
  activeDecision?: Decision | null;
  hasSavedNote: boolean;
  hasSavedDeepDive: boolean;
}

export type CardDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
