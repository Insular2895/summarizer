import type { ApiKeyFlags, DecisionSlot, DeepDives, HistoryEntry, Notes, Playlist, SaveState, SourceJob, VisualMode } from "../features/session/session.types.ts";
import type { ExportState, ReceiptExportState } from "../features/export/export.types.ts";
import type { Decision } from "../features/review/review.types.ts";
import { useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useRef, useState } from "react";
import homePearlRibbon from "../assets/summariz-home-pearl-ribbon.webp";
import pearlRibbonsBackground from "../assets/summariz-pearl-ribbons.webp";
import { REVIEW_LAYOUT_VARIANT } from "../features/review/layoutVariant.ts";
import { loadDecisions } from "../features/session/decisions.ts";
import { limitHistoryEntries, readStoredValue, storageKeysFor } from "../features/session/storage.ts";
import { HISTORY_STORAGE_KEY, INITIAL_PLAYLIST, REMOTE_PREVIEW, VISUAL_MODE_STORAGE_KEY } from "./config.ts";
import { sectionFromUrl } from "./navigation.ts";

export function useSessionState() {
  const initialDecisions = loadDecisions(INITIAL_PLAYLIST.id, INITIAL_PLAYLIST.videos);
  const [section, setSection] = useState(sectionFromUrl);
  const [currentPlaylist, setCurrentPlaylist] = useState<Playlist>(INITIAL_PLAYLIST);
  const [decisions, setDecisions] = useState<DecisionSlot[]>(initialDecisions);
  const [videoIndex, setVideoIndex] = useState(() => {
    const firstPending = initialDecisions.findIndex((decision) => !decision);
    return firstPending < 0 ? INITIAL_PLAYLIST.videos.length : firstPending;
  });
  const [lastDecision, setLastDecision] = useState<{ index: number; decision: Decision } | null>(null);
  const [reviewingSavedCards, setReviewingSavedCards] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState("summary");
  const [isDeciding, setIsDeciding] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceState, setSourceState] = useState("idle");
  const [sourceError, setSourceError] = useState("");
  const [sourceJob, setSourceJob] = useState<SourceJob | null>(null);
  const remoteSubmissionRef = useRef<{ url: string | FormData; key: string; pending: boolean } | null>(null);
  const remoteSubmissionStarted = useRef(false);
  const [videoImportAvailable, setVideoImportAvailable] = useState(false);
  const [videoAnalysisMode, setVideoAnalysisMode] = useState<VisualMode>(() => {
    const mode = readStoredValue(VISUAL_MODE_STORAGE_KEY, "auto");
    return ["auto", "always", "off"].includes(mode) ? mode : "auto";
  });
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>(() => limitHistoryEntries(readStoredValue(HISTORY_STORAGE_KEY, [])));
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [finalized, setFinalized] = useState(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).finalized, false));
  const [maxiBrainAvailable, setMaxiBrainAvailable] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [apiKeys, setApiKeys] = useState<ApiKeyFlags>({ geminiSummary: false, geminiSummaryBackup: false, geminiDeepDive: false });
  const [apiKeySettings, setApiKeySettings] = useState({ open: false, reason: "settings" });
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [notes, setNotes] = useState<Notes>(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).notes, {}));
  const [deepDives, setDeepDives] = useState<DeepDives>(() => readStoredValue(storageKeysFor(INITIAL_PLAYLIST.id).deepDives, {}));
  const [sessionHydrated, setSessionHydrated] = useState(true);
  const [sessionSaveState, setSessionSaveState] = useState<SaveState>(REMOTE_PREVIEW ? "local" : "saved");
  const [exportState, setExportState] = useState<ExportState>({ status: "idle", format: null, fileName: "", progress: null, message: "" });
  const [pendingExportReceiptId, setPendingExportReceiptId] = useState<string | null>(null);
  const [receiptExportState, setReceiptExportState] = useState<ReceiptExportState>({ status: "idle", format: null, message: "" });
  const ambientBackgroundRef = useRef<HTMLDivElement>(null);
  const activePlaylistIdRef = useRef<string>(INITIAL_PLAYLIST.id);
  const currentPlaylistRef = useRef<Playlist>(INITIAL_PLAYLIST);
  const quotaSeenRef = useRef(new Set<string>());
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
  const activeHistoryEntry: HistoryEntry | null = finalized ? null : {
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

  return {
    initialDecisions,
    section,
    setSection,
    currentPlaylist,
    setCurrentPlaylist,
    decisions,
    setDecisions,
    videoIndex,
    setVideoIndex,
    lastDecision,
    setLastDecision,
    reviewingSavedCards,
    setReviewingSavedCards,
    detailOpen,
    setDetailOpen,
    detailTab,
    setDetailTab,
    isDeciding,
    setIsDeciding,
    announcement,
    setAnnouncement,
    sourceUrl,
    setSourceUrl,
    sourceState,
    setSourceState,
    sourceError,
    setSourceError,
    sourceJob,
    setSourceJob,
    remoteSubmissionRef,
    remoteSubmissionStarted,
    videoImportAvailable,
    setVideoImportAvailable,
    videoAnalysisMode,
    setVideoAnalysisMode,
    historyEntries,
    setHistoryEntries,
    selectedHistoryId,
    setSelectedHistoryId,
    finalized,
    setFinalized,
    maxiBrainAvailable,
    setMaxiBrainAvailable,
    geminiAvailable,
    setGeminiAvailable,
    apiKeys,
    setApiKeys,
    apiKeySettings,
    setApiKeySettings,
    quotaDialogOpen,
    setQuotaDialogOpen,
    notes,
    setNotes,
    deepDives,
    setDeepDives,
    sessionHydrated,
    setSessionHydrated,
    sessionSaveState,
    setSessionSaveState,
    exportState,
    setExportState,
    pendingExportReceiptId,
    setPendingExportReceiptId,
    receiptExportState,
    setReceiptExportState,
    ambientBackgroundRef,
    activePlaylistIdRef,
    currentPlaylistRef,
    quotaSeenRef,
    reducedMotion,
    x,
    rotate,
    keepTintOpacity,
    discardTintOpacity,
    scale,
    playlist,
    videos,
    totalVideos,
    playlistProcessing,
    decidedCount,
    keptCount,
    discardedCount,
    reviewComplete,
    waitingForCards,
    activeVideo,
    lightRibbon,
    backgroundRibbon,
    currentPosition,
    progressPercent,
    activeHistoryEntry,
    selectedHistory,
    exportWorkflowOpen,
    hasOpenDialog,
  };
}

export type SessionState = ReturnType<typeof useSessionState>;
