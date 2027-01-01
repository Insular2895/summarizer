import type { VisualAnalysis } from "./video.types.ts";
import text from "./content/fr.json";

function visualStatus(visual?: VisualAnalysis): string {
  if (visual?.status === "complete") {
    return visual.coverage === "full" ? text.analysis.complete : text.analysis.passages;
  }
  if (visual?.status === "partial") return text.analysis.partial;
  if (visual?.status === "quota") return text.analysis.quota;
  if (visual?.status === "unavailable") return text.analysis.unavailable;
  if (visual?.status === "free_project_unconfirmed") return text.analysis.unconfirmed;
  return "";
}

export function VideoAnalysisStatus({ visual }: { visual?: VisualAnalysis }) {
  const label = visualStatus(visual);
  return label ? <span className="visual-analysis-status" title={visual?.reason}>{label}</span> : null;
}
