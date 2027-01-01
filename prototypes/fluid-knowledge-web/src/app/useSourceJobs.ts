import type { Playlist, SourceJob } from "../features/session/session.types.ts";
import { useCallback, useEffect } from "react";
import { attachFrameUrls } from "../features/export/evidenceFrames.ts";
import { decisionMapFor, loadDecisions, restoreDecisions } from "../features/session/decisions.ts";
import { readStoredValue, saveStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { getRemoteAnalysis, launchRemoteAnalysis } from "../remote-analysis.js";
import { ACTIVE_JOB_STORAGE_KEY, REMOTE_ANALYSIS, REMOTE_PREVIEW } from "./config.ts";
import type { SessionState } from "./useSessionState.ts";
import type { Navigation } from "./useNavigation.ts";

export function useSourceJobs(session: SessionState & Navigation) {
  const {
    activePlaylistIdRef,
    currentPlaylistRef,
    navigateTo,
    quotaSeenRef,
    remoteSubmissionRef,
    remoteSubmissionStarted,
    setCurrentPlaylist,
    setDecisions,
    setDeepDives,
    setDetailOpen,
    setExportState,
    setFinalized,
    setLastDecision,
    setNotes,
    setPendingExportReceiptId,
    setQuotaDialogOpen,
    setReviewingSavedCards,
    setSessionHydrated,
    setSourceError,
    setSourceJob,
    setSourceState,
    setSourceUrl,
    setVideoIndex,
    sourceJob,
    videoAnalysisMode,
  } = session;

  const playlistFromJob = useCallback((job: SourceJob): Playlist => {
    const cards = Array.isArray(job?.cards) ? job.cards.map((card) => attachFrameUrls(card, job.id)) : [];
    const singleVideo = job.kind === "video_file" || job.kind === "youtube_video";
    const name = job.title || (singleVideo ? "Vidéo" : "Playlist YouTube");
    const rawTitle = name === "Playlist YouTube" ? "YouTube" : name;
    const displayTitle = /^playlist\b/i.test(rawTitle)
      ? `${rawTitle} — Synthèses YouTube`
      : `Playlist ${rawTitle} — Synthèses YouTube`;
    return {
      id: job.id,
      name,
      title: singleVideo ? name : displayTitle,
      sourceLabel: job.total
        ? `${cards.length} résumé${cards.length > 1 ? "s" : ""} prêt${cards.length > 1 ? "s" : ""} sur ${job.total}`
        : "Analyse en cours",
      videos: cards,
      total: job.total || cards.length,
      failed: job.failed || 0,
      jobStatus: job.status,
      visualProcessing: Boolean(job.visualProcessing),
      nextRetryAt: job.nextRetryAt || null,
      batchSize: job.batchSize || 50,
      currentBatch: job.currentBatch || null,
      totalBatches: job.totalBatches || null,
      batchStart: job.batchStart || null,
      batchEnd: job.batchEnd || null,
    };
  }, []);

  const applyJobUpdate = useCallback((job: SourceJob) => {
    setSourceJob(job);
    if (job.status === "failed") {
      setSourceState("error");
      setSourceError(job.error === "api_key_required"
        ? "Ajoute une clé Gemini pour produire les résumés."
        : job.error === "youtube_pagination_incomplete"
          ? "YouTube annonce davantage de vidéos que la version locale de yt-dlp ne peut en charger. Mets les dépendances à jour puis relance le job."
          : job.error === "video_import_unavailable"
            ? "La vidéo ou sa transcription ne peut pas être lue. Essaie un fichier valide avec une transcription SRT, VTT ou TXT."
            : job.message || "La source n’a pas pu être traitée.");
    } else if (job.status === "paused_quota") {
      setSourceState("paused");
      if (!quotaSeenRef.current.has(job.id)) {
        quotaSeenRef.current.add(job.id);
        setQuotaDialogOpen(true);
      }
    } else if (job.status === "completed" || job.cards?.length) {
      setSourceState("ready");
      setSourceError("");
    } else {
      setSourceState("processing");
      setSourceError("");
    }

    if (activePlaylistIdRef.current === job.id) {
      const nextPlaylist = playlistFromJob(job);
      const previousVideos = currentPlaylistRef.current.videos;
      setCurrentPlaylist(nextPlaylist);
      setDecisions((currentDecisions) => restoreDecisions(
        nextPlaylist.videos,
        currentDecisions,
        decisionMapFor(previousVideos, currentDecisions),
      ));
      setVideoIndex((currentIndex) => {
        const activeId = previousVideos[currentIndex]?.id;
        const nextIndex = nextPlaylist.videos.findIndex((video) => video.id === activeId);
        return nextIndex >= 0 ? nextIndex : Math.min(currentIndex, nextPlaylist.videos.length);
      });
    }
  }, [playlistFromJob]);

  const activateJob = useCallback((job: SourceJob, { navigate = true } = {}) => {
    const nextPlaylist = playlistFromJob(job);
    const keys = storageKeysFor(job.id);
    const localDecisions = loadDecisions(job.id, nextPlaylist.videos);
    const storedPosition = readStoredValue<number | null>(keys.position, null);
    activePlaylistIdRef.current = job.id;
    saveStoredValue(ACTIVE_JOB_STORAGE_KEY, job.id);
    setSessionHydrated(REMOTE_ANALYSIS);
    setSourceUrl(job.kind === "video_file" ? "" : job.url || "");
    setCurrentPlaylist(nextPlaylist);
    setDecisions(localDecisions);
    setNotes(readStoredValue(keys.notes, {}));
    setDeepDives(readStoredValue(keys.deepDives, {}));
    setFinalized(readStoredValue(keys.finalized, false));
    const firstPending = localDecisions.findIndex((decision) => !decision);
    const fallbackPosition = firstPending < 0 ? nextPlaylist.videos.length : firstPending;
    setVideoIndex(storedPosition !== null && Number.isInteger(storedPosition) && storedPosition >= 0 && storedPosition <= nextPlaylist.videos.length
      ? storedPosition
      : fallbackPosition);
    setLastDecision(null);
    setReviewingSavedCards(false);
    setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" });
    setPendingExportReceiptId(null);
    setDetailOpen(false);
    if (navigate) navigateTo("review");
    if (REMOTE_ANALYSIS) return;

    fetch(`/api/review-sessions/${encodeURIComponent(job.id)}`, { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((session) => {
        if (!session || activePlaylistIdRef.current !== job.id) return;
        const latestPlaylist = currentPlaylistRef.current;
        const sessionVideos = latestPlaylist.id === job.id ? latestPlaylist.videos : nextPlaylist.videos;
        const restoredDecisions = restoreDecisions(
          sessionVideos,
          session.decisions,
          session.decisionByVideoId,
        );
        setDecisions(restoredDecisions);
        setNotes(session.notes && typeof session.notes === "object" ? session.notes : {});
        setDeepDives(session.deepDives && typeof session.deepDives === "object" ? session.deepDives : {});
        setFinalized(Boolean(session.finalized));
        const firstPendingIndex = restoredDecisions.findIndex((decision) => !decision);
        const fallbackIndex = firstPendingIndex < 0 ? sessionVideos.length : firstPendingIndex;
        setVideoIndex(Number.isInteger(session.currentIndex) && session.currentIndex >= 0 && session.currentIndex <= sessionVideos.length
          ? session.currentIndex
          : fallbackIndex);
      })
      .catch(() => {})
      .finally(() => {
        if (activePlaylistIdRef.current === job.id) setSessionHydrated(true);
      });
  }, [navigateTo, playlistFromJob]);

  useEffect(() => {
    if (REMOTE_ANALYSIS) {
      const controller = new AbortController();
      getRemoteAnalysis(undefined, controller.signal)
        .then((job) => {
          if (controller.signal.aborted || remoteSubmissionStarted.current) return;
          if (!job) return;
          applyJobUpdate(job);
          activateJob(job, { navigate: false });
        })
        .catch(() => {});
      return () => controller.abort();
    }
    if (REMOTE_PREVIEW) return;
    const jobId = readStoredValue(ACTIVE_JOB_STORAGE_KEY, "");
    const endpoint = jobId && typeof jobId === "string"
      ? `/api/youtube/jobs/${encodeURIComponent(jobId)}`
      : "/api/youtube/jobs";
    fetch(endpoint, { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => {
        const job = payload?.jobs
          ? payload.jobs.find((item: SourceJob) => ["queued", "running", "paused_quota", "paused_key"].includes(item.status))
            ?? payload.jobs.find((item: SourceJob) => item.reviewSession
              && !item.reviewSession.finalized
              && (item.reviewSession.decidedCount > 0 || item.reviewSession.noteCount > 0 || item.reviewSession.deepDiveVideoCount > 0))
          : payload;
        if (!job) return;
        applyJobUpdate(job);
        activateJob(job, { navigate: false });
      })
      .catch(() => {});
  }, [activateJob, applyJobUpdate]);

  useEffect(() => {
    if (!sourceJob?.id || !["queued", "running", "paused_quota"].includes(sourceJob.status)) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const job = REMOTE_ANALYSIS
          ? await getRemoteAnalysis(sourceJob.id, signal)
          : await fetch(`/api/youtube/jobs/${encodeURIComponent(sourceJob.id)}`, { headers: { accept: "application/json" }, signal })
            .then((response) => response.ok ? response.json() : null);
        if (!signal.aborted && job) applyJobUpdate(job);
      } catch (error) {
        if ((error as { code?: string }).code === "SIGN_IN_REQUIRED") return;
      }
      if (!signal.aborted) timer = window.setTimeout(poll, 5_000);
    };
    timer = window.setTimeout(poll, 5_000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [applyJobUpdate, sourceJob?.id, sourceJob?.status]);

  const submitSource = async (source: string | FormData, submittedCreatorName = "") => {
    if (REMOTE_ANALYSIS) {
      const previous = remoteSubmissionRef.current;
      if (previous?.pending) return;
      remoteSubmissionStarted.current = true;
      const submission = {
        url: source,
        key: previous?.url === source ? previous.key : crypto.randomUUID(),
        pending: true,
      };
      remoteSubmissionRef.current = submission;
      setSourceJob(null);
      setSourceState("processing");
      setSourceError("");
      try {
        const job = await launchRemoteAnalysis(source, submission.key, submittedCreatorName);
        remoteSubmissionRef.current = null;
        applyJobUpdate(job);
      } catch (error) {
        submission.pending = false;
        setSourceState("error");
        setSourceError((error as Error).message);
      }
      return;
    }

    setSourceJob(null);
    setSourceState("processing");
    setSourceError("");
    try {
      const imported = source instanceof FormData;
      if (imported) source.set("visualMode", videoAnalysisMode);
      const response = await fetch("/api/youtube/jobs", {
        method: "POST",
        headers: imported ? { accept: "application/json" } : { "content-type": "application/json", accept: "application/json" },
        body: imported ? source : JSON.stringify({
          url: source,
          visualMode: videoAnalysisMode,
          creatorName: submittedCreatorName,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "La playlist ne peut pas être analysée.");
      applyJobUpdate(payload);
    } catch (error) {
      setSourceState("error");
      setSourceError(error instanceof Error ? error.message : "La playlist ne peut pas être analysée.");
    }
  };

  return {
    playlistFromJob,
    applyJobUpdate,
    activateJob,
    submitSource,
  };
}

export type SourceJobs = ReturnType<typeof useSourceJobs>;
