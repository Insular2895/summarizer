export interface VisualAnalysis {
  status?: string;
  coverage?: string;
  reason?: string;
}

export interface EvidenceFrame {
  filename: string;
  caption: string;
}

export interface Video {
  id: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  points: string[];
  fullSummary: string;
  actions?: unknown;
  thumbnail?: string | null;
  duration?: string | null;
  local?: boolean;
  visual?: VisualAnalysis;
  videoId?: string;
  sourceFile?: string;
  remote?: boolean;
  frames?: EvidenceFrame[];
  frameBase?: string;
}
