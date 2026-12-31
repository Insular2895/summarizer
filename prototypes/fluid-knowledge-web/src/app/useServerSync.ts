import { useEffect } from "react";
import { decisionMapFor } from "../features/session/decisions.ts";
import { REMOTE_PREVIEW } from "./config.ts";
import type { SessionState } from "./useSessionState.ts";

export function useServerSync(session: SessionState) {
  const {
    currentPlaylist,
    currentPlaylistRef,
    decisions,
    deepDives,
    finalized,
    notes,
    playlist,
    sessionHydrated,
    setApiKeys,
    setGeminiAvailable,
    setMaxiBrainAvailable,
    setSessionSaveState,
    setVideoImportAvailable,
    videoIndex,
    videos,
  } = session;

  useEffect(() => {
    if (REMOTE_PREVIEW || !sessionHydrated) return undefined;
    setSessionSaveState("saving");
    const timer = window.setTimeout(() => {
      fetch(`/api/review-sessions/${encodeURIComponent(playlist.id)}`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          decisions,
          decisionByVideoId: decisionMapFor(videos, decisions),
          notes,
          deepDives,
          currentIndex: videoIndex,
          finalized,
        }),
      })
        .then((response) => {
          if (!response.ok) throw new Error("sync_failed");
          setSessionSaveState("saved");
        })
        .catch(() => setSessionSaveState("local"));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [decisions, deepDives, finalized, notes, playlist.id, sessionHydrated, videoIndex, videos]);

  useEffect(() => {
    currentPlaylistRef.current = currentPlaylist;
  }, [currentPlaylist]);

  useEffect(() => {
    if (REMOTE_PREVIEW) return undefined;
    let cancelled = false;
    fetch("/api/capabilities", { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((capabilities) => {
        if (!cancelled) {
          setMaxiBrainAvailable(Boolean(capabilities?.maxiBrainExport));
          setGeminiAvailable(Boolean(capabilities?.geminiDeepDive));
          setVideoImportAvailable(Boolean(capabilities?.videoImport));
          setApiKeys({
            geminiSummary: Boolean(capabilities?.apiKeys?.geminiSummary),
            geminiSummaryBackup: Boolean(capabilities?.apiKeys?.geminiSummaryBackup),
            geminiDeepDive: Boolean(capabilities?.apiKeys?.geminiDeepDive),
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMaxiBrainAvailable(false);
          setGeminiAvailable(false);
          setVideoImportAvailable(false);
          setApiKeys({ geminiSummary: false, geminiSummaryBackup: false, geminiDeepDive: false });
        }
      });
    return () => { cancelled = true; };
  }, []);
}
