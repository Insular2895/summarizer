import { IS_LEGACY_REVIEW } from "./layoutVariant.ts";
import type { ReviewPlaylist } from "./review.types.ts";
import text from "./content/fr.json";

interface ReviewHeadingProps {
  playlist: ReviewPlaylist;
  position?: number;
  totalVideos?: number;
  progressPercent?: number;
}

function playlistStatus(playlist: ReviewPlaylist): string | null {
  if (playlist.jobStatus === "paused_quota") return text.status.pausedQuota;
  if (playlist.jobStatus === "completed") return null;
  if (playlist.jobStatus !== "queued" && playlist.jobStatus !== "running") return playlist.sourceLabel;

  let status = playlist.visualProcessing ? text.status.visual : text.status.running;
  const readyCount = playlist.videos.length;
  if (readyCount) {
    const readyLabel = readyCount === 1 ? text.status.firstReady : `${readyCount} ${text.status.ready}`;
    status = `${readyLabel} · ${status}`;
  }
  if (playlist.currentBatch && (playlist.totalBatches ?? 0) > 1) {
    status += ` · ${text.status.batch} ${playlist.currentBatch}/${playlist.totalBatches}`;
  }
  return status;
}

export function ReviewHeading({ playlist, position, totalVideos, progressPercent }: ReviewHeadingProps) {
  const status = playlistStatus(playlist);
  return (
    <header className={IS_LEGACY_REVIEW ? "page-heading" : "page-heading review-heading"}>
      <div>
        {IS_LEGACY_REVIEW ? <p className="eyebrow">{playlist.sourceLabel} · {playlist.title}</p> : null}
        <h1>{IS_LEGACY_REVIEW ? text.legacyTitle : playlist.name}</h1>
        {IS_LEGACY_REVIEW || status ? <p role="status">{IS_LEGACY_REVIEW ? text.legacyIntro : status}</p> : null}
      </div>
      {position ? <div className="page-progress"><span>{position} {text.positionSeparator} {totalVideos}</span><strong>{progressPercent}%</strong></div> : null}
    </header>
  );
}
