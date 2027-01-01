import type { HistoryEntry } from "../features/session/session.types.ts";
import { useCallback } from "react";
import { buildExportEntries } from "../features/export/exportEntries.ts";
import { downloadPortableExport } from "../features/export/portableExport.ts";
import { historyJobId, readStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { getRemoteAnalysis } from "../remote-analysis.js";
import { REMOTE_ANALYSIS } from "./config.ts";
import type { SessionState } from "./useSessionState.ts";
import type { SourceJobs } from "./useSourceJobs.ts";

export function useHistoryActions(session: SessionState & SourceJobs) {
  const {
    deepDives,
    notes,
    playlist,
    playlistFromJob,
    receiptExportState,
    setAnnouncement,
    setHistoryEntries,
    setReceiptExportState,
    setSelectedHistoryId,
    videos,
  } = session;

  const deleteHistoryEntry = useCallback((entryId: string) => {
    setHistoryEntries((current) => current.filter((entry) => entry.id !== entryId));
    setSelectedHistoryId(null);
    setAnnouncement("Reçu retiré de cet historique local. Maxi Brain, les téléchargements et les sources restent intacts.");
  }, []);

  const deleteHistoryEntries = useCallback((entryIds: string[]) => {
    const ids = new Set(entryIds);
    if (!ids.size) return;
    setHistoryEntries((current) => current.filter((entry) => !ids.has(entry.id)));
    setSelectedHistoryId((current) => current && ids.has(current) ? null : current);
    setAnnouncement(`${ids.size} reçu${ids.size > 1 ? "s" : ""} retiré${ids.size > 1 ? "s" : ""} de History. Les contenus et exports restent intacts.`);
  }, []);

  const clearHistory = useCallback(() => {
    setHistoryEntries([]);
    setSelectedHistoryId(null);
    setAnnouncement("Historique local vidé. Maxi Brain, les téléchargements et les sources restent intacts.");
  }, []);

  const loadHistoryExport = useCallback(async (entry: HistoryEntry) => {
    const jobId = historyJobId(entry);
    let sourceVideos = videos;
    let sourceNotes = notes;
    let sourceDeepDives = deepDives;

    if (jobId !== playlist.id) {
      if (!jobId) throw new Error("La source de ce reçu n'est plus disponible pour un nouvel export.");
      const job = REMOTE_ANALYSIS
        ? await getRemoteAnalysis(jobId)
        : await fetch(`/api/youtube/jobs/${encodeURIComponent(jobId)}`, { headers: { accept: "application/json" } })
          .then((response) => response.ok ? response.json() : null);
      if (!job) throw new Error("La source de ce reçu n'est plus disponible pour un nouvel export.");
      sourceVideos = playlistFromJob(job).videos;
      const keys = storageKeysFor(jobId);
      sourceNotes = readStoredValue(keys.notes, {});
      sourceDeepDives = readStoredValue(keys.deepDives, {});
      if (!REMOTE_ANALYSIS) {
        const session = await fetch(`/api/review-sessions/${encodeURIComponent(jobId)}`, { headers: { accept: "application/json" } })
          .then((response) => response.ok ? response.json() : null)
          .catch(() => null);
        if (session?.notes) sourceNotes = session.notes;
        if (session?.deepDives) sourceDeepDives = session.deepDives;
      }
    }

    const decisionByVideo = new Map((entry.decisions || []).map((decision) => [decision.id, decision.decision]));
    const receiptDecisions = sourceVideos.map((video) => (
      decisionByVideo.get(video.id) ?? decisionByVideo.get(video.videoId ?? "") ?? null
    ));
    const exportEntries = buildExportEntries(sourceVideos, receiptDecisions, sourceNotes, sourceDeepDives);
    if (!exportEntries.length) throw new Error("Ce reçu ne contient aucune fiche gardée à exporter.");
    return { playlistTitle: entry.sourceTitle, entries: exportEntries };
  }, [deepDives, notes, playlist.id, playlistFromJob, videos]);

  const exportHistoryReceipt = useCallback(async (entry: HistoryEntry, format: string) => {
    if (receiptExportState.status === "exporting") return;
    setReceiptExportState({ status: "exporting", format, message: `Préparation du ${format === "pdf" ? "PDF" : "ZIP"}…` });
    try {
      const source = await loadHistoryExport(entry);
      const exportedAt = new Date().toISOString();
      await downloadPortableExport(format, {
        ...source,
        receiptId: `${entry.id}-${format}-${Date.now()}`,
        exportedAt,
      });
      setHistoryEntries((current) => current.map((item) => item.id === entry.id ? {
        ...item,
        lastDownloadedAt: exportedAt,
        lastDownloadedFormat: format,
      } : item));
      setReceiptExportState({
        status: "success",
        format,
        message: `${format === "pdf" ? "PDF propre" : "ZIP Markdown"} téléchargé. La destination d'origine reste inchangée.`,
      });
    } catch (error) {
      setReceiptExportState({
        status: "error",
        format,
        message: error instanceof Error ? error.message : "L'export n'a pas pu être préparé.",
      });
    }
  }, [loadHistoryExport, receiptExportState.status]);

  return {
    deleteHistoryEntry,
    deleteHistoryEntries,
    clearHistory,
    loadHistoryExport,
    exportHistoryReceipt,
  };
}

export type HistoryActions = ReturnType<typeof useHistoryActions>;
