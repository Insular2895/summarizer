import { useEffect } from "react";
import { decisionMapFor } from "../features/session/decisions.ts";
import { saveStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { HISTORY_STORAGE_KEY } from "./config.ts";
import type { SessionState } from "./useSessionState.ts";

export function usePersistence(session: SessionState) {
  const {
    decisions,
    deepDives,
    finalized,
    historyEntries,
    notes,
    playlist,
    selectedHistoryId,
    setReceiptExportState,
    videoIndex,
    videos,
  } = session;

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).decisions, decisions), [decisions, playlist.id]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).decisionMap, decisionMapFor(videos, decisions)), [decisions, playlist.id, videos]);

  useEffect(() => saveStoredValue(HISTORY_STORAGE_KEY, historyEntries), [historyEntries]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).finalized, finalized), [finalized, playlist.id]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).notes, notes), [notes, playlist.id]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).deepDives, deepDives), [deepDives, playlist.id]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).position, videoIndex), [playlist.id, videoIndex]);

  useEffect(() => setReceiptExportState({ status: "idle", format: null, message: "" }), [selectedHistoryId]);
}
