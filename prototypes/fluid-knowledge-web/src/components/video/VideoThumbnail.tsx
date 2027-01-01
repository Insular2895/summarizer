import { useState } from "react";
import { VideoIcon } from "@radix-ui/react-icons";
import type { Video } from "./video.types.ts";
import text from "./content/fr.json";

interface VideoThumbnailProps {
  video: Pick<Video, "id" | "title" | "thumbnail" | "duration" | "local">;
  onOpen?: () => void;
  showDuration?: boolean;
}

interface ThumbnailState {
  key: string;
  source: string | null;
  failed: boolean;
}

export function VideoThumbnail({ video, onOpen, showDuration = true }: VideoThumbnailProps) {
  const key = `${video.id}:${video.thumbnail ?? ""}`;
  const [stored, setStored] = useState<ThumbnailState>({ key: "", source: null, failed: false });
  const current = stored.key === key ? stored : { key, source: video.thumbnail ?? null, failed: false };
  const available = Boolean(current.source) && !current.failed;

  const showFallback = () => {
    const fallback = current.source?.replace(/\/maxresdefault\.jpg$/i, "/hqdefault.jpg");
    if (fallback && fallback !== current.source) setStored({ key, source: fallback, failed: false });
    else setStored({ key, source: null, failed: true });
  };

  const content = (
    <div className="thumbnail-wrap">
      {available ? (
        <img
          className="thumbnail-main"
          src={current.source ?? undefined}
          alt={video.local ? `${text.captureOf} ${video.title}` : `${text.thumbnailOf} ${video.title}`}
          draggable="false"
          onError={showFallback}
        />
      ) : (
        <div className="thumbnail-unavailable" role="img" aria-label={video.local ? text.captureUnavailable : text.youtubeUnavailable}>
          <VideoIcon width="30" height="30" aria-hidden="true" />
          <span>{text.unavailable}</span>
        </div>
      )}
      {showDuration && video.duration ? <span className="duration">{video.duration}</span> : null}
    </div>
  );

  if (!onOpen) return content;

  // Le nom accessible reprend le texte visible, sinon la commande vocale ne trouve pas le bouton.
  const label = `${text.openDetailOf} ${video.title}`;
  return (
    <button
      className="thumbnail-button"
      type="button"
      onClick={onOpen}
      aria-label={available ? label : `${label}. ${text.unavailable}`}
      title={text.openDetail}
    >
      {content}
    </button>
  );
}
