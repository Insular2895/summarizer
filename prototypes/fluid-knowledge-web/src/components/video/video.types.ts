export interface VisualAnalysis {
  status?: string;
  coverage?: string;
  reason?: string;
}

export interface Video {
  id: string;
  title: string;
  source: string;
  summary: string;
  points: string[];
  fullSummary: string;
  actions?: unknown;
  thumbnail?: string | null;
  duration?: string | null;
  local?: boolean;
  visual?: VisualAnalysis;
}
