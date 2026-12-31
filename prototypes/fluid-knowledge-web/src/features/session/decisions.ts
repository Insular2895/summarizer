import { readStoredValue, storageKeysFor } from "./storage.ts";

export function normalizeDecisions(stored, videoCount) {
  const source = Array.isArray(stored) ? stored : [];
  return Array.from({ length: videoCount }, (_, index) => {
    const decision = source[index];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

export function decisionMapFor(videos, decisions) {
  return Object.fromEntries(videos
    .map((video, index) => [video.remote ? video.id : video.videoId || video.id, decisions[index]])
    .filter(([, decision]) => decision === "keep" || decision === "discard"));
}

export function decisionsFromMap(videos, stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  return videos.map((video) => {
    const decision = stored[video.remote ? video.id : video.videoId || video.id];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

export function restoreDecisions(videos, storedDecisions, storedMap) {
  return decisionsFromMap(videos, storedMap) ?? normalizeDecisions(storedDecisions, videos.length);
}

export function loadDecisions(playlistId, videos) {
  const keys = storageKeysFor(playlistId);
  const positional = normalizeDecisions(readStoredValue(keys.decisions, []), videos.length);
  const mapped = decisionsFromMap(videos, readStoredValue(keys.decisionMap, null));
  if (!mapped) return positional;
  const mappedCount = mapped.filter(Boolean).length;
  const positionalCount = positional.filter(Boolean).length;
  return mappedCount >= positionalCount ? mapped : positional;
}
