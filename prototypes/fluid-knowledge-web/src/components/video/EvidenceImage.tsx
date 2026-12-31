import type { Video } from "./video.types.ts";
import { frameUrl } from "../../features/export/evidenceFrames.ts";

export function renderEvidenceImage(video: Video, { src, alt }: { src?: string; alt?: string }) {
  const frame = video.frames?.find(({ filename }) => src === `frames/${filename}`);
  const url = frame ? frameUrl(video, frame.filename) : null;
  if (frame && url) return <img className="video-evidence-frame" src={url} alt={alt || frame.caption} loading="lazy" />;
  return video.visual || !src ? null : <img src={src} alt={alt || ""} loading="lazy" />;
}
