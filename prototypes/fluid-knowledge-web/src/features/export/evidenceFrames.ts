import type { EvidenceFrame, Video } from "../../components/video/video.types.ts";
export interface LoadedFrame extends EvidenceFrame {
  bytes: Uint8Array;
}

export function frameUrl(video: Pick<Video, "frameBase">, filename: string) {
  return video.frameBase && /^[a-f0-9]{32}\.jpg$/.test(filename)
    ? `${video.frameBase}/${filename}` : null;
}

export function attachFrameUrls(video: Video, jobId: string): Video {
  if (!video.frames?.length) return video;
  const frameBase = `/api/youtube/jobs/${encodeURIComponent(jobId)}/frames`;
  const next = { ...video, frameBase };
  return video.local ? { ...next, thumbnail: frameUrl(next, video.frames[0].filename) } : next;
}

export async function readExportFrames(video: Video): Promise<LoadedFrame[]> {
  const frames = await Promise.all((video.frames || []).map(async (frame) => {
    const url = frameUrl(video, frame.filename);
    if (!url) return null;
    try {
      const response = await fetch(url);
      if (!response.ok || response.headers.get("content-type") !== "image/jpeg") return null;
      return { ...frame, bytes: new Uint8Array(await response.arrayBuffer()) };
    } catch {
      return null;
    }
  }));
  return frames.filter((frame) => frame !== null);
}
