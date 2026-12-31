import type { Video } from "../../components/video/video.types.ts";
import type { DecisionSlot } from "./session.types.ts";
import { readStoredValue, storageKeysFor } from "./storage.ts";

export function normalizeDecisions(stored: unknown, videoCount: number): DecisionSlot[] {
  const source = Array.isArray(stored) ? stored : [];
  return Array.from({ length: videoCount }, (_, index) => {
    const decision = source[index];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

export function decisionMapFor(videos: Video[], decisions: DecisionSlot[]): Record<string, DecisionSlot> {
  return Object.fromEntries(videos
    .map((video, index) => [video.remote ? video.id : video.videoId || video.id, decisions[index]])
    .filter(([, decision]) => decision === "keep" || decision === "discard"));
}

export function decisionsFromMap(videos: Video[], stored: unknown): DecisionSlot[] | null {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  return videos.map((video) => {
    const decision = (stored as Record<string, unknown>)[video.remote ? video.id : video.videoId || video.id];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

export function restoreDecisions(videos: Video[], storedDecisions: unknown, storedMap: unknown) {
  return decisionsFromMap(videos, storedMap) ?? normalizeDecisions(storedDecisions, videos.length);
}

export function loadDecisions(playlistId: string, videos: Video[]) {
  const keys = storageKeysFor(playlistId);
  const positional = normalizeDecisions(readStoredValue(keys.decisions, []), videos.length);
  const mapped = decisionsFromMap(videos, readStoredValue(keys.decisionMap, null));
  if (!mapped) return positional;
  const mappedCount = mapped.filter(Boolean).length;
  const positionalCount = positional.filter(Boolean).length;
  return mappedCount >= positionalCount ? mapped : positional;
}
