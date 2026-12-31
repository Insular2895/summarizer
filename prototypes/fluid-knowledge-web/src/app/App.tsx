import homePearlRibbon from "../assets/summariz-home-pearl-ribbon.webp";
import { GearIcon } from "@radix-ui/react-icons";
import { animate, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import pearlRibbonsBackground from "../assets/summariz-pearl-ribbons.webp";
import { ApiKeySettingsDialog } from "../features/api-keys/ApiKeySettingsDialog.tsx";
import { QuotaDialog } from "../features/api-keys/QuotaDialog.tsx";
import { CompletionWorkspace } from "../features/completion/CompletionWorkspace.tsx";
import { FinalizedWorkspace } from "../features/completion/FinalizedWorkspace.tsx";
import { LocalMaxiBrainAction } from "../features/completion/LocalMaxiBrainAction.tsx";
import { RemoteMaxiBrainAction } from "../features/completion/RemoteMaxiBrainAction.tsx";
import { DetailDialog } from "../features/detail/DetailDialog.tsx";
import { ExportWorkflowAnimation, ExportWorkflowPreview } from "../features/export/ExportWorkflowAnimation.tsx";
import { attachFrameUrls } from "../features/export/evidenceFrames.ts";
import { FRAME_LINE, buildExportEntries, reviewForMaxiBrain, slugifyFilename } from "../features/export/exportEntries.ts";
import { downloadPortableExport, exportIsBusy, yieldToBrowser } from "../features/export/portableExport.ts";
import { HistoryDetailDialog } from "../features/history/HistoryDetailDialog.tsx";
import { HistoryWorkspace } from "../features/history/HistoryWorkspace.tsx";
import { HomeBrand } from "../features/home/HomeBrand.tsx";
import { HomeWorkspace } from "../features/home/HomeWorkspace.tsx";
import { ReviewWorkspace } from "../features/review/ReviewWorkspace.tsx";
import { WaitingWorkspace } from "../features/review/WaitingWorkspace.tsx";
import { REVIEW_LAYOUT_VARIANT } from "../features/review/layoutVariant.ts";
import { decisionMapFor, loadDecisions, restoreDecisions } from "../features/session/decisions.ts";
import { historyJobId, limitHistoryEntries, readStoredValue, saveStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { getRemoteAnalysis, launchRemoteAnalysis } from "../remote-analysis.js";
import { ACTIVE_JOB_STORAGE_KEY, EMPTY_DEEP_DIVES, EXPORT_WORKFLOW_PREVIEW, HISTORY_STORAGE_KEY, INITIAL_PLAYLIST, REMOTE_ANALYSIS, REMOTE_PREVIEW, VISUAL_MODE_STORAGE_KEY } from "./config.ts";
import { navigation, sectionFromUrl } from "./navigation.ts";

export function App() {
  const initialDecisions = loadDecisions(INITIAL_PLAYLIST.id, INITIAL_PLAYLIST.videos);
  const [section, setSection] = useState(sectionFromUrl);
  const [currentPlaylist, setCurrentPlaylist] = useState(INITIAL_PLAYLIST);
  const [decisions, setDecisions] = useState(initialDecisions);
  const [videoIndex, setVideoIndex] = useState(() => {
    const firstPending = initialDecisions.findIndex((decision) => !decision);
    return firstPending < 0 ? INITIAL_PLAYLIST.videos.length : firstPending;
  });
  const [lastDecision, setLastDecision] = useState(null);
  const [reviewingSavedCards, setReviewingSavedCards] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("summary");
  const [isDeciding, setIsDeciding] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceState, setSourceState] = useState("idle");
  const [sourceError, setSourceError] = useState("");
  const [sourceJob, setSourceJob] = useState(null);
  const remoteSubmissionRef = useRef(null);
  const remoteSubmissionStarted = useRef(false);
  const [videoImportAvailable, setVideoImportAvailable] = useState(false);
  const [videoAnalysisMode, setVideoAnalysisMode] = useState(() => {
    const mode = readStoredValue(VISUAL_MODE_STORAGE_KEY, "auto");
    return ["auto", "always", "off"].includes(mode) ? mode : "auto";
  });
  const [historyEntries, setHistoryEntries] = useState(() => limitHistoryEntries(readStoredValue(HISTORY_STORAGE_KEY, [])));
  const [selectedHistoryId, setSelectedHistoryId] = useState(null);
  const [finalized, setFinalized] = useState(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).finalized, false));
  const [maxiBrainAvailable, setMaxiBrainAvailable] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [apiKeys, setApiKeys] = useState({ geminiSummary: false, geminiSummaryBackup: false, geminiDeepDive: false });
  const [apiKeySettings, setApiKeySettings] = useState({ open: false, reason: "settings" });
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [notes, setNotes] = useState(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).notes, {}));
  const [deepDives, setDeepDives] = useState(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).deepDives, {}));
  const [sessionHydrated, setSessionHydrated] = useState(true);
  const [sessionSaveState, setSessionSaveState] = useState(REMOTE_PREVIEW ? "local" : "saved");
  const [exportState, setExportState] = useState({ status: "idle", format: null, fileName: "", progress: null, message: "" });
  const [pendingExportReceiptId, setPendingExportReceiptId] = useState(null);
  const [receiptExportState, setReceiptExportState] = useState({ status: "idle", format: null, message: "" });
  const ambientBackgroundRef = useRef(null);
  const activePlaylistIdRef = useRef(INITIAL_PLAYLIST.id);
  const currentPlaylistRef = useRef(INITIAL_PLAYLIST);
  const quotaSeenRef = useRef(new Set());
  const reducedMotion = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-140, 0, 140], [-7, 0, 7]);
  const keepTintOpacity = useTransform(x, [8, 52, 160], [0, 0.24, 0.72]);
  const discardTintOpacity = useTransform(x, [-160, -52, -8], [0.72, 0.24, 0]);
  const scale = useTransform(x, [-300, 0, 300], [0.985, 1, 0.985]);
  const playlist = currentPlaylist;
  const videos = currentPlaylist.videos;
  const totalVideos = Math.max(currentPlaylist.total || 0, videos.length);
  const playlistProcessing = ["queued", "running", "paused_quota"].includes(currentPlaylist.jobStatus);
  const decidedCount = decisions.filter(Boolean).length;
  const keptCount = decisions.filter((decision) => decision === "keep").length;
  const discardedCount = decisions.filter((decision) => decision === "discard").length;
  const reviewComplete = videos.length > 0 && decidedCount === videos.length && !playlistProcessing;
  const waitingForCards = videos.length === 0 || (decidedCount === videos.length && playlistProcessing && !reviewingSavedCards);
  const activeVideo = videoIndex < videos.length ? videos[videoIndex] : null;
  const lightRibbon = section === "home"
    || (section === "review" && REVIEW_LAYOUT_VARIANT === "integrated-card" && !reviewComplete && !finalized);
  const backgroundRibbon = lightRibbon ? homePearlRibbon : pearlRibbonsBackground;
  const currentPosition = reviewComplete ? totalVideos : activeVideo ? videoIndex + 1 : decidedCount;
  const progressPercent = totalVideos ? Math.round((currentPosition / totalVideos) * 100) : 0;
  const activeHistoryEntry = finalized ? null : {
    id: `active-${playlist.id}`,
    sourceTitle: playlist.title,
    finishedAt: null,
    videoCount: totalVideos,
    keptCount,
    discardedCount,
    failedCount: playlist.failed || 0,
    finalStatus: playlist.jobStatus === "paused_quota" ? "En pause · quota API" : reviewComplete ? "Prête à terminer" : playlistProcessing ? "Traitement en cours" : "Review",
    exportStatus: "En attente",
    destination: null,
    decisions: videos.map((video, index) => ({ id: video.id, title: video.title, url: video.url, decision: decisions[index] })),
    active: true,
  };
  const selectedHistory = selectedHistoryId === activeHistoryEntry?.id
    ? activeHistoryEntry
    : historyEntries.find((entry) => entry.id === selectedHistoryId) ?? null;
  const exportWorkflowOpen = ["preparing", "processing", "success", "error", "cancelled"].includes(exportState.status);
  const hasOpenDialog = detailOpen || Boolean(selectedHistory) || apiKeySettings.open || quotaDialogOpen || exportWorkflowOpen;

  useEffect(() => {
    if (!hasOpenDialog) return undefined;

    const body = document.body;
    const scrollY = window.scrollY;
    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const previousStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;

    return () => {
      Object.assign(body.style, previousStyles);
      window.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
    };
  }, [hasOpenDialog]);

  const showSection = useCallback((nextSection) => {
    setSection(nextSection);
    setDetailOpen(false);
    setSelectedHistoryId(null);
  }, []);

  const navigateTo = useCallback((nextSection) => {
    if (nextSection === sectionFromUrl()) return;
    const url = new URL(window.location.href);
    if (nextSection === "review" && !REMOTE_PREVIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", nextSection);
    window.history.pushState(null, "", url);
    showSection(nextSection);
  }, [showSection]);

  useEffect(() => {
    const restoreSection = () => showSection(sectionFromUrl());
    window.addEventListener("popstate", restoreSection);
    return () => window.removeEventListener("popstate", restoreSection);
  }, [showSection]);

  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).decisions, decisions), [decisions, playlist.id]);
  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).decisionMap, decisionMapFor(videos, decisions)), [decisions, playlist.id, videos]);
  useEffect(() => saveStoredValue(HISTORY_STORAGE_KEY, historyEntries), [historyEntries]);
  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).finalized, finalized), [finalized, playlist.id]);
  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).notes, notes), [notes, playlist.id]);
  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).deepDives, deepDives), [deepDives, playlist.id]);
  useEffect(() => saveStoredValue(storageKeysFor(playlist.id).position, videoIndex), [playlist.id, videoIndex]);
  useEffect(() => setReceiptExportState({ status: "idle", format: null, message: "" }), [selectedHistoryId]);

  useEffect(() => {
    const background = ambientBackgroundRef.current;
    if (!background || reducedMotion) return undefined;

    let animationFrame = null;
    const moveWithPointer = (event) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      const horizontal = ((event.clientX / Math.max(window.innerWidth, 1)) - 0.5) * 18;
      const vertical = ((event.clientY / Math.max(window.innerHeight, 1)) - 0.5) * 12;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        background.style.setProperty("--ambient-parallax-x", `${horizontal.toFixed(2)}px`);
        background.style.setProperty("--ambient-parallax-y", `${vertical.toFixed(2)}px`);
      });
    };
    const resetPointer = () => {
      background.style.setProperty("--ambient-parallax-x", "0px");
      background.style.setProperty("--ambient-parallax-y", "0px");
    };

    window.addEventListener("pointermove", moveWithPointer, { passive: true });
    window.addEventListener("blur", resetPointer);
    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      window.removeEventListener("pointermove", moveWithPointer);
      window.removeEventListener("blur", resetPointer);
    };
  }, [reducedMotion]);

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

  const playlistFromJob = useCallback((job) => {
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

  const applyJobUpdate = useCallback((job) => {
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

  const activateJob = useCallback((job, { navigate = true } = {}) => {
    const nextPlaylist = playlistFromJob(job);
    const keys = storageKeysFor(job.id);
    const localDecisions = loadDecisions(job.id, nextPlaylist.videos);
    const storedPosition = readStoredValue(keys.position, null);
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
    setVideoIndex(Number.isInteger(storedPosition) && storedPosition >= 0 && storedPosition <= nextPlaylist.videos.length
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
          ? payload.jobs.find((item) => ["queued", "running", "paused_quota", "paused_key"].includes(item.status))
            ?? payload.jobs.find((item) => item.reviewSession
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
    let timer;
    const poll = async () => {
      try {
        const job = REMOTE_ANALYSIS
          ? await getRemoteAnalysis(sourceJob.id, signal)
          : await fetch(`/api/youtube/jobs/${encodeURIComponent(sourceJob.id)}`, { headers: { accept: "application/json" }, signal })
            .then((response) => response.ok ? response.json() : null);
        if (!signal.aborted && job) applyJobUpdate(job);
      } catch (error) {
        if (error.code === "SIGN_IN_REQUIRED") return;
      }
      if (!signal.aborted) timer = window.setTimeout(poll, 5_000);
    };
    timer = window.setTimeout(poll, 5_000);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [applyJobUpdate, sourceJob?.id, sourceJob?.status]);

  const returnCard = useCallback(() => {
    animate(
      x,
      0,
      reducedMotion
        ? { duration: 0.1 }
        : { duration: 0.28, ease: [0.4, 0, 0.2, 1] },
    );
  }, [reducedMotion, x]);

  const decide = useCallback(async (decision, options = {}) => {
    if (!activeVideo || !sessionHydrated || isDeciding || reviewComplete || finalized) return;
    setIsDeciding(true);
    const direction = decision === "keep" ? 1 : -1;

    if (options.animateCard !== false) {
      await animate(
        x,
        direction * 920,
        reducedMotion
          ? { duration: 0.12 }
          : { duration: 0.34, ease: [0.4, 0, 0.2, 1] },
      );
    }

    setDecisions((current) => {
      const next = [...current];
      next[videoIndex] = decision;
      return next;
    });
    setLastDecision({ index: videoIndex, decision });
    setAnnouncement(`${activeVideo.title} — ${decision === "keep" ? "gardée" : "écartée"}`);
    const nextIndex = Math.min(videoIndex + 1, videos.length);
    setVideoIndex(nextIndex);
    if (nextIndex >= videos.length && playlistProcessing) setReviewingSavedCards(false);
    x.set(0);
    setIsDeciding(false);
  }, [activeVideo, finalized, isDeciding, playlistProcessing, reducedMotion, reviewComplete, sessionHydrated, videoIndex, videos.length, x]);

  const undo = useCallback(() => {
    if (!lastDecision || isDeciding) return;
    setDecisions((current) => {
      const next = [...current];
      next[lastDecision.index] = null;
      return next;
    });
    setVideoIndex(lastDecision.index);
    setAnnouncement(`Décision annulée pour ${videos[lastDecision.index].title}`);
    setLastDecision(null);
    setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" });
    setPendingExportReceiptId(null);
    x.set(0);
  }, [isDeciding, lastDecision, x]);

  const handleDragEnd = useCallback((event, info) => {
    if (event.type === "pointercancel" || Math.abs(info.offset.x) <= Math.abs(info.offset.y) * 1.25) {
      returnCard();
      return;
    }
    const projected = info.offset.x + info.velocity.x * 0.14;
    if (projected > 132) void decide("keep");
    else if (projected < -132) void decide("discard");
    else returnCard();
  }, [decide, returnCard]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && detailOpen) {
        setDetailOpen(false);
        return;
      }
      if (event.key === "Escape" && selectedHistoryId) {
        setSelectedHistoryId(null);
        return;
      }
      if (section !== "review" || selectedHistoryId || isDeciding || reviewComplete || finalized || !activeVideo) return;
      const interactiveTarget = event.target instanceof Element
        && event.target.closest("button, a, input, textarea, select, [contenteditable='true']");
      if (interactiveTarget) return;
      if (detailOpen) return;

      if (event.altKey || event.metaKey || event.ctrlKey) {
        if (!event.altKey && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();
          undo();
        }
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        setDetailTab("summary");
        setDetailOpen(true);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        void decide("keep");
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        void decide("discard");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeVideo, decide, detailOpen, finalized, isDeciding, reviewComplete, section, selectedHistoryId, undo]);

  const completeExport = useCallback(({ destination, exportStatus, receiptId, exportedAt, format, fileName = "" }) => {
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

  const exportSelection = useCallback(async (format) => {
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

  const deleteHistoryEntry = useCallback((entryId) => {
    setHistoryEntries((current) => current.filter((entry) => entry.id !== entryId));
    setSelectedHistoryId(null);
    setAnnouncement("Reçu retiré de cet historique local. Maxi Brain, les téléchargements et les sources restent intacts.");
  }, []);

  const deleteHistoryEntries = useCallback((entryIds) => {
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

  const loadHistoryExport = useCallback(async (entry) => {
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
      decisionByVideo.get(video.id) ?? decisionByVideo.get(video.videoId) ?? null
    ));
    const exportEntries = buildExportEntries(sourceVideos, receiptDecisions, sourceNotes, sourceDeepDives);
    if (!exportEntries.length) throw new Error("Ce reçu ne contient aucune fiche gardée à exporter.");
    return { playlistTitle: entry.sourceTitle, entries: exportEntries };
  }, [deepDives, notes, playlist.id, playlistFromJob, videos]);

  const exportHistoryReceipt = useCallback(async (entry, format) => {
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

  const submitSource = async (source, submittedCreatorName = "") => {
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
        setSourceError(error.message);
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

  function openHome() {
    navigateTo("home");
    window.scrollTo(0, 0);
  }

  const currentMaxiBrainAction = keptCount > 0 && (reviewComplete || finalized)
    ? REMOTE_ANALYSIS && /^job_[a-f0-9]{24}$/.test(playlist.id)
      ? (
        <RemoteMaxiBrainAction
          key={playlist.id}
          jobId={playlist.id}
          getReview={() => reviewForMaxiBrain(videos.map((video, index) => ({ id: video.id, decision: decisions[index] })), notes, deepDives)}
          onDelivered={finalized ? undefined : () => completeExport({
            destination: "Maxi Brain",
            exportStatus: "Reçu par l'inbox",
            receiptId: `${playlist.id}-maxi-brain`,
            exportedAt: new Date().toISOString(),
            format: "maxi-brain",
          })}
          onWorkflowChange={finalized ? undefined : ({ status, message, retry = null }) => setExportState({
            status,
            format: "maxi-brain",
            fileName: "",
            progress: null,
            message,
            retry,
          })}
        />
      )
      : maxiBrainAvailable ? <LocalMaxiBrainAction exporting={exportIsBusy(exportState.status)} onExport={exportSelection} /> : null
    : null;

  const archivedJobId = REMOTE_ANALYSIS && selectedHistory && !selectedHistory.active && selectedHistory.keptCount > 0
    ? historyJobId(selectedHistory) : null;
  const archivedMaxiBrainAction = /^job_[a-f0-9]{24}$/.test(archivedJobId ?? "") ? (
    <RemoteMaxiBrainAction
      key={archivedJobId}
      jobId={archivedJobId}
      getReview={() => {
        const keys = storageKeysFor(archivedJobId);
        return reviewForMaxiBrain(selectedHistory.decisions, readStoredValue(keys.notes, {}), readStoredValue(keys.deepDives, {}));
      }}
    />
  ) : null;

  return (
    <div className="app-shell" data-section={section} data-export-preview={EXPORT_WORKFLOW_PREVIEW ? "true" : undefined}>
      <div ref={ambientBackgroundRef} className="ambient-background" data-light-ribbon={lightRibbon} aria-hidden="true">
        <img className="ambient-ribbon ambient-ribbon-primary" src={backgroundRibbon} alt="" decoding="async" fetchPriority="low" draggable="false" />
        <img className="ambient-ribbon ambient-ribbon-secondary" src={backgroundRibbon} alt="" decoding="async" fetchPriority="low" draggable="false" />
      </div>
      <aside className="sidebar" aria-label="Navigation principale">
        <HomeBrand onClick={openHome} current={section === "home"} />
        <nav className="sidebar-nav">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-label={label} aria-current={section === id ? "page" : undefined} data-active={section === id} onClick={() => navigateTo(id)}>
              <Icon width="20" height="20" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        {!REMOTE_PREVIEW ? <button className="sidebar-settings" type="button" aria-label="Clés API" onClick={() => setApiKeySettings({ open: true, reason: "settings" })}>
          <GearIcon width="20" height="20" aria-hidden="true" />
          <span>Clés API</span>
        </button> : null}
      </aside>

      <header className="compact-header">
        <HomeBrand onClick={openHome} current={section === "home"} />
        {!REMOTE_PREVIEW ? <button className="icon-button" type="button" aria-label="Clés API" onClick={() => setApiKeySettings({ open: true, reason: "settings" })}>
          <GearIcon width="21" height="21" />
        </button> : null}
      </header>

      <main className="workspace">
        {EXPORT_WORKFLOW_PREVIEW ? <ExportWorkflowPreview /> : section === "review" ? (
          finalized ? (
            <FinalizedWorkspace onHistory={() => navigateTo("history")} onHome={openHome} maxiBrainAction={currentMaxiBrainAction} />
          ) : reviewComplete ? (
            <CompletionWorkspace
              keptCount={keptCount}
              discardedCount={discardedCount}
              totalVideos={totalVideos}
              maxiBrainAction={currentMaxiBrainAction}
              exportState={exportState}
              onExport={exportSelection}
              onUndo={undo}
            />
          ) : waitingForCards ? (
            <WaitingWorkspace
              playlist={playlist}
              readyCount={videos.length}
              decidedCount={decidedCount}
              sourceError={sourceError}
              onHome={openHome}
              onOpenApiKeys={() => setApiKeySettings({ open: true, reason: "quota" })}
              onReadCards={() => { setVideoIndex(0); setReviewingSavedCards(true); }}
            />
          ) : (
            <ReviewWorkspace
              video={activeVideo}
              playlist={playlist}
              position={videoIndex + 1}
              totalVideos={totalVideos}
              progressPercent={progressPercent}
              memory={{
                activeDecision: decisions[videoIndex],
                hasSavedNote: Boolean(notes[activeVideo.id]?.trim()),
                hasSavedDeepDive: Boolean(deepDives[activeVideo.id]?.length),
              }}
              cardMotion={{ x, rotate, scale, keepTintOpacity, discardTintOpacity, reducedMotion }}
              isDeciding={isDeciding || !sessionHydrated}
              canUndo={Boolean(lastDecision)}
              onDragEnd={handleDragEnd}
              onDecide={decide}
              onUndo={undo}
              onOpenDetail={() => { setDetailTab("summary"); setDetailOpen(true); }}
            />
          )
        ) : section === "home" ? (
          <HomeWorkspace
            sourceUrl={sourceUrl}
            onSourceChange={(url) => {
              setSourceUrl(url);
              if (sourceState === "error") {
                setSourceState("idle");
                setSourceError("");
              }
            }}
            sourceState={sourceState}
            sourceJob={sourceJob}
            sourceError={sourceError}
            onSubmit={submitSource}
            importAvailable={videoImportAvailable}
            onReview={() => {
              if (sourceJob?.id === playlist.id) navigateTo("review");
              else if (sourceJob) activateJob(sourceJob);
            }}
            onOpenApiKeys={() => setApiKeySettings({ open: true, reason: "quota" })}
          />
        ) : (
          <HistoryWorkspace
            activeEntry={activeHistoryEntry}
            entries={historyEntries}
            onOpen={setSelectedHistoryId}
            onReview={() => navigateTo("review")}
            onClearHistory={clearHistory}
            onRemoveEntries={deleteHistoryEntries}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navigation principale mobile">
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-label={label} aria-current={section === id ? "page" : undefined} data-active={section === id} onClick={() => navigateTo(id)}>
            <Icon width="22" height="22" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {exportWorkflowOpen ? (
        <div className="export-workflow-overlay" role="dialog" aria-modal="true" aria-label="Progression de l’export">
          <ExportWorkflowAnimation
            mode="live"
            status={exportState.status}
            progress={exportState.progress}
            cardCount={keptCount}
            format={exportState.format}
            fileName={exportState.fileName}
            message={exportState.message}
            onRetry={exportState.retry ?? (exportState.format ? () => void exportSelection(exportState.format) : undefined)}
            onDismiss={() => setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" })}
            onContinue={exportState.status === "success" ? openCompletedExportReceipt : undefined}
          />
        </div>
      ) : null}

      {detailOpen && activeVideo && !reviewComplete && !finalized ? (
        <DetailDialog
          video={activeVideo}
          tab={detailTab}
          setTab={setDetailTab}
          note={notes[activeVideo.id] || ""}
          onNoteChange={(value) => setNotes((current) => ({ ...current, [activeVideo.id]: value }))}
          savedDeepDives={deepDives[activeVideo.id] || EMPTY_DEEP_DIVES}
          onDeepDiveSaved={(entry) => setDeepDives((current) => ({
            ...current,
            [activeVideo.id]: [...(current[activeVideo.id] || []), entry].slice(-50),
          }))}
          saveState={sessionSaveState}
          geminiAvailable={geminiAvailable}
          geminiConfigured={apiKeys.geminiDeepDive}
          onOpenApiKeys={(reason = "first-use") => setApiKeySettings({ open: true, reason })}
          onQuotaReached={() => setQuotaDialogOpen(true)}
          onAnnounce={setAnnouncement}
          onClose={() => setDetailOpen(false)}
          onSwipeDecision={(decision) => {
            setDetailOpen(false);
            void decide(decision, { animateCard: false });
          }}
          isDeciding={isDeciding}
          reducedMotion={reducedMotion}
        />
      ) : null}

      {selectedHistory ? (
        <HistoryDetailDialog
          entry={selectedHistory}
          maxiBrainAction={archivedMaxiBrainAction}
          onClose={() => setSelectedHistoryId(null)}
          onReview={() => navigateTo("review")}
          onDelete={deleteHistoryEntry}
          onExport={(format) => void exportHistoryReceipt(selectedHistory, format)}
          exportState={receiptExportState}
        />
      ) : null}

      {apiKeySettings.open ? (
        <ApiKeySettingsDialog
          reason={apiKeySettings.reason}
          configured={apiKeys}
          onConfigured={setApiKeys}
          videoAnalysisMode={videoAnalysisMode}
          onVideoAnalysisModeChange={(mode) => {
            setVideoAnalysisMode(mode);
            saveStoredValue(VISUAL_MODE_STORAGE_KEY, mode);
          }}
          onClose={() => setApiKeySettings({ open: false, reason: "settings" })}
        />
      ) : null}

      {quotaDialogOpen ? (
        <QuotaDialog
          onOpenSettings={() => {
            setQuotaDialogOpen(false);
            setApiKeySettings({ open: true, reason: "quota" });
          }}
          onClose={() => setQuotaDialogOpen(false)}
        />
      ) : null}

      <p className="sr-only" aria-live="polite">{announcement}</p>
    </div>
  );
}
