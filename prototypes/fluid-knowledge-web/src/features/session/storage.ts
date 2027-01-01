import type { HistoryEntry } from "./session.types.ts";
import { HISTORY_LIMIT } from "../../app/config.ts";

export function storageKeysFor(playlistId: string) {
  const legacy = playlistId === "playlist-32";
  return {
    decisions: legacy ? "fluid-knowledge-playlist-32-decisions" : `fluid-knowledge-${playlistId}-decisions`,
    decisionMap: legacy ? "fluid-knowledge-playlist-32-decision-map" : `fluid-knowledge-${playlistId}-decision-map`,
    finalized: legacy ? "fluid-knowledge-playlist-32-finalized" : `fluid-knowledge-${playlistId}-finalized`,
    notes: legacy ? "fluid-knowledge-playlist-32-notes" : `fluid-knowledge-${playlistId}-notes`,
    deepDives: `fluid-knowledge-${playlistId}-deep-dives`,
    position: `fluid-knowledge-${playlistId}-position`,
  };
}

export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredValue(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The prototype remains usable when private browsing blocks local storage.
  }
}

export function limitHistoryEntries(entries: HistoryEntry[]) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  return entries.filter((entry) => {
    if (!entry?.id || seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  }).slice(0, HISTORY_LIMIT);
}

export function historyJobId(entry: Pick<HistoryEntry, "id" | "jobId">) {
  return entry.jobId || /^(job_[a-f0-9]{24})-\d+$/.exec(entry.id)?.[1];
}
