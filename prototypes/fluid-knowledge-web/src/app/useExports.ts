import { useCallback } from "react";
import { FRAME_LINE, buildExportEntries, slugifyFilename } from "../features/export/exportEntries.ts";
import { downloadPortableExport, exportIsBusy, yieldToBrowser } from "../features/export/portableExport.ts";
import { limitHistoryEntries } from "../features/session/storage.ts";
import type { SessionState } from "./useSessionState.ts";
import type { Navigation } from "./useNavigation.ts";

interface CompletedExport {
  destination: string;
  exportStatus: string;
  receiptId: string;
  exportedAt: string;
  format: string;
  fileName?: string;
}

export function useExports(session: SessionState & Navigation) {
  const {
    decisions,
    deepDives,
    discardedCount,
    exportState,
    keptCount,
    navigateTo,
    notes,
    pendingExportReceiptId,
    playlist,
    reviewComplete,
    setAnnouncement,
    setExportState,
    setFinalized,
    setHistoryEntries,
    setPendingExportReceiptId,
    setSelectedHistoryId,
    totalVideos,
    videos,
  } = session;

  const completeExport = useCallback(({ destination, exportStatus, receiptId, exportedAt, format, fileName = "" }: CompletedExport) => {
    const entry = {
      id: receiptId,
      jobId: playlist.id,
      sourceTitle: playlist.title,
      finishedAt: exportedAt,
      videoCount: totalVideos,
      keptCount,
      discardedCount,
      failedCount: playlist.failed || 0,
      finalStatus: "Terminé",
      exportStatus,
      destination,
      decisions: videos.map((video, index) => ({ id: video.id, title: video.title, url: video.url, decision: decisions[index] })),
      active: false,
    };
    setHistoryEntries((current) => limitHistoryEntries([entry, ...current.filter((item) => item.id !== entry.id)]));
    setFinalized(true);
    setPendingExportReceiptId(entry.id);
    setExportState((current) => ({
      ...current,
      status: "success",
      format: format || current.format || destination,
      fileName: fileName || current.fileName,
      progress: 100,
      message: `Export confirmé vers ${destination}.`,
      retry: null,
    }));
    setAnnouncement(`Export prêt vers ${destination}`);
  }, [decisions, discardedCount, keptCount, playlist.failed, playlist.id, playlist.title, totalVideos, videos]);

  const openCompletedExportReceipt = useCallback(() => {
    const receiptId = pendingExportReceiptId;
    setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" });
    setPendingExportReceiptId(null);
    navigateTo("history");
    if (receiptId) setSelectedHistoryId(receiptId);
  }, [navigateTo, pendingExportReceiptId]);

  const exportSelection = useCallback(async (format: string) => {
    if (!reviewComplete || exportIsBusy(exportState.status)) return;
    const entries = buildExportEntries(videos, decisions, notes, deepDives);
    const exportedAt = new Date().toISOString();
    const receiptId = `${playlist.id}-${Date.now()}`;
    const exportSlug = slugifyFilename(playlist.title.split("—")[0].trim());
    const fileName = format === "pdf"
      ? `${exportSlug}-${entries.length}-videos.pdf`
      : format === "zip"
        ? `${exportSlug}-${entries.length}-videos.zip`
        : "";

    if (format === "none") {
      completeExport({
        destination: "Aucun fichier",
        exportStatus: "Aucun contenu gardé",
        receiptId,
        exportedAt,
        format: "Aucun fichier",
      });
      return;
    }

    setExportState({ status: "preparing", format, fileName, progress: null, message: "Collecte des connaissances sélectionnées…" });
    await yieldToBrowser();

    try {
      setExportState({ status: "processing", format, fileName, progress: null, message: "Assemblage du document…" });
      await yieldToBrowser();
      if (format === "zip" || format === "pdf") {
        await downloadPortableExport(format, {
          playlistTitle: playlist.title,
          entries,
          receiptId,
          exportedAt,
        });
        completeExport({
          destination: format === "zip" ? "ZIP Markdown" : "PDF propre",
          exportStatus: "Téléchargement lancé",
          receiptId,
          exportedAt,
          format,
          fileName,
        });
        return;
      }

      if (format === "maxi-brain") {
        const response = await fetch("/api/exports/maxi-brain", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            receiptId,
            exportedAt,
            playlist: playlist.title,
            entries: entries.map(({ id, videoId, title, url, fullSummary, sourceFile, note, deepDives: savedDeepDives }) => ({
              id: videoId || id,
              title,
              url,
              fullSummary: fullSummary.replace(FRAME_LINE, "$1"),
              sourceFile,
              note,
              deepDives: savedDeepDives,
            })),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "Maxi Brain n'a pas confirmé l'export.");
        completeExport({ destination: "Maxi Brain", exportStatus: "Reçu par l'inbox", receiptId: payload.receiptId || receiptId, exportedAt, format });
      }
    } catch (error) {
      setExportState({ status: "error", format, fileName, progress: null, message: error instanceof Error ? error.message : "L'export a échoué." });
    }
  }, [completeExport, decisions, deepDives, exportState.status, notes, playlist, reviewComplete, videos]);

  return {
    completeExport,
    openCompletedExportReceipt,
    exportSelection,
  };
}

export type Exports = ReturnType<typeof useExports>;
