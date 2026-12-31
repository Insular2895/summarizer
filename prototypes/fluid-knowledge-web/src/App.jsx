import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeftIcon,
  ArchiveIcon,
  BookmarkIcon,
  CardStackIcon,
  CheckIcon,
  CheckCircledIcon,
  ChatBubbleIcon,
  ChevronRightIcon,
  ClockIcon,
  CopyIcon,
  Cross1Icon,
  CrossCircledIcon,
  DownloadIcon,
  DotsHorizontalIcon,
  ExclamationTriangleIcon,
  ExternalLinkIcon,
  FileIcon,
  FileTextIcon,
  GearIcon,
  InfoCircledIcon,
  LockClosedIcon,
  LightningBoltIcon,
  MagnifyingGlassIcon,
  OpenInNewWindowIcon,
  Pencil2Icon,
  PlusIcon,
  ReaderIcon,
  ReloadIcon,
  TrashIcon,
  UploadIcon,
  VideoIcon,
} from "@radix-ui/react-icons";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { SiGooglegemini, SiYoutube } from "react-icons/si";
import homePearlRibbon from "./assets/summariz-home-pearl-ribbon.webp";
import summarizLogo from "./assets/summariz-logo.svg";
import pearlRibbonsBackground from "./assets/summariz-pearl-ribbons.webp";
import { Check } from "./components/animate-ui/icons/check.jsx";
import { Upload } from "./components/animate-ui/icons/upload.jsx";
import homeExample from "./home-example.js";
import playlist32 from "./generated/playlist32.json";
import examplePlaylist from "./generated/playlist32.example.json";
import { ExportWorkflowAnimation, ExportWorkflowPreview } from "./ExportWorkflowAnimation.jsx";
import { getRemoteAnalysis, launchRemoteAnalysis } from "./remote-analysis.js";
import { remarkReadingSummary } from "./reading-summary.mjs";
import { extractSubcategories } from "./summary-card.mjs";
import { RemoteMaxiBrainAction } from "./RemoteMaxiBrainAction.jsx";

const REMOTE_ANALYSIS = import.meta.env.VITE_TRANSCRIPT_REMOTE_ANALYSIS === "1";
const REMOTE_PREVIEW = REMOTE_ANALYSIS || import.meta.env.VITE_TRANSCRIPT_REMOTE_PREVIEW === "1";
const ANALYSIS_DISABLED = REMOTE_PREVIEW && !REMOTE_ANALYSIS;
const EXPORT_WORKFLOW_PREVIEW = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("exportWorkflow") === "preview";
const initialVideos = REMOTE_PREVIEW ? examplePlaylist : playlist32;

const INITIAL_PLAYLIST = {
  id: REMOTE_PREVIEW ? "vercel-preview" : "playlist-32",
  name: REMOTE_PREVIEW ? "Vidéos de démonstration" : "Playlist 32",
  title: REMOTE_PREVIEW ? "Vidéos de démonstration" : "Playlist 32 — Synthèses YouTube",
  sourceLabel: `${initialVideos.length} résumé${initialVideos.length > 1 ? "s" : ""} structuré${initialVideos.length > 1 ? "s" : ""}`,
  videos: initialVideos,
  total: initialVideos.length,
  jobStatus: "completed",
};

const navigation = [
  { id: "review", label: "Review", icon: CardStackIcon },
  { id: "history", label: "History", icon: ClockIcon },
];

// The legacy query flag exposes the earlier Review layout with the same session.
const REVIEW_LAYOUT_VARIANT = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("reviewLayout") === "legacy"
  ? "legacy"
  : "integrated-card";

const HISTORY_STORAGE_KEY = "fluid-knowledge-history";
const HISTORY_LIMIT = 30;
const ACTIVE_JOB_STORAGE_KEY = "fluid-knowledge-active-youtube-job";
const VISUAL_MODE_STORAGE_KEY = "summariz-video-analysis-mode";
const FRAME_LINE = /^!\[([^\]\n]*)\]\(frames\/([a-f0-9]{32}\.jpg)\)$/gm;
const EMPTY_DEEP_DIVES = [];

function sectionFromUrl() {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "home" || view === "history" || view === "review") return view;
  return REMOTE_PREVIEW ? "home" : "review";
}

function storageKeysFor(playlistId) {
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

function readStoredValue(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveStoredValue(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The prototype remains usable when private browsing blocks local storage.
  }
}

function limitHistoryEntries(entries) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  return entries.filter((entry) => {
    if (!entry?.id || seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  }).slice(0, HISTORY_LIMIT);
}

function historyJobId(entry) {
  return entry.jobId || /^(job_[a-f0-9]{24})-\d+$/.exec(entry.id)?.[1];
}

function reviewForMaxiBrain(audit, notes, deepDives) {
  return audit.map(({ id, decision }) => {
    const note = notes[id];
    const dives = deepDiveMarkdown(deepDives[id] || []);
    return {
      id,
      decision: decision === "keep" ? "KEPT" : decision === "discard" ? "DISCARDED" : "PENDING",
      ...(decision === "keep" && (typeof note === "string" || dives)
        ? { note: `${note ?? ""}${dives}`.trim() } : {}),
    };
  });
}

function slugifyFilename(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 72) || "video";
}

function buildExportEntries(videos, decisions, notes, deepDives) {
  return videos
    .map((video, index) => ({
      ...video,
      decision: decisions[index],
      note: notes[video.id] || "",
      deepDives: deepDives[video.id] || [],
    }))
    .filter((video) => video.decision === "keep");
}

function buildReadme(playlistTitle, entries, exportedAt) {
  const list = entries.map((video, index) => `${index + 1}. ${video.local ? video.title : `[${video.title}](${video.url})`}`).join("\n");
  return `# ${playlistTitle}\n\nExporté le ${new Date(exportedAt).toLocaleString("fr-FR")}\n\n${entries.length} vidéo${entries.length > 1 ? "s" : ""} gardée${entries.length > 1 ? "s" : ""}.\n\n## Contenu\n\n${list}\n`;
}

function frameUrl(video, filename) {
  return video.frameBase && /^[a-f0-9]{32}\.jpg$/.test(filename)
    ? `${video.frameBase}/${filename}` : null;
}

function attachFrameUrls(video, jobId) {
  if (!video.frames?.length) return video;
  const frameBase = `/api/youtube/jobs/${encodeURIComponent(jobId)}/frames`;
  const next = { ...video, frameBase };
  return video.local ? { ...next, thumbnail: frameUrl(next, video.frames[0].filename) } : next;
}

async function readExportFrames(video) {
  const frames = await Promise.all((video.frames || []).map(async (frame) => {
    const url = frameUrl(video, frame.filename);
    if (!url) return null;
    try {
      const response = await fetch(url);
      if (!response.ok || response.headers.get("content-type") !== "image/jpeg") return null;
      return { ...frame, bytes: new Uint8Array(await response.arrayBuffer()) };
    } catch {
      return null;
    }
  }));
  return frames.filter(Boolean);
}

function renderEvidenceImage(video, { src, alt }) {
  const frame = video.frames?.find(({ filename }) => src === `frames/${filename}`);
  const url = frame ? frameUrl(video, frame.filename) : null;
  if (url) return <img className="video-evidence-frame" src={url} alt={alt || frame.caption} loading="lazy" />;
  return video.visual || !src ? null : <img src={src} alt={alt || ""} loading="lazy" />;
}

function visualStatus(visual) {
  if (visual?.status === "complete") {
    return visual.coverage === "full" ? "Analyse visuelle complète" : "Passages analysés";
  }
  if (visual?.status === "partial") return "Analyse visuelle partielle";
  if (visual?.status === "quota") return "Résumé texte · quota vidéo";
  if (visual?.status === "unavailable") return "Résumé texte · visuel indisponible";
  if (visual?.status === "free_project_unconfirmed") return "Résumé texte · projet gratuit à confirmer";
  return "";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function normalizeDecisions(stored, videoCount) {
  const source = Array.isArray(stored) ? stored : [];
  return Array.from({ length: videoCount }, (_, index) => {
    const decision = source[index];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

function decisionMapFor(videos, decisions) {
  return Object.fromEntries(videos
    .map((video, index) => [video.remote ? video.id : video.videoId || video.id, decisions[index]])
    .filter(([, decision]) => decision === "keep" || decision === "discard"));
}

function decisionsFromMap(videos, stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  return videos.map((video) => {
    const decision = stored[video.remote ? video.id : video.videoId || video.id];
    return decision === "keep" || decision === "discard" ? decision : null;
  });
}

function restoreDecisions(videos, storedDecisions, storedMap) {
  return decisionsFromMap(videos, storedMap) ?? normalizeDecisions(storedDecisions, videos.length);
}

function loadDecisions(playlistId, videos) {
  const keys = storageKeysFor(playlistId);
  const positional = normalizeDecisions(readStoredValue(keys.decisions, []), videos.length);
  const mapped = decisionsFromMap(videos, readStoredValue(keys.decisionMap, null));
  if (!mapped) return positional;
  const mappedCount = mapped.filter(Boolean).length;
  const positionalCount = positional.filter(Boolean).length;
  return mappedCount >= positionalCount ? mapped : positional;
}

function deepDiveMarkdown(entries) {
  if (!entries?.length) return "";
  return `\n\n## Approfondissements IA sauvegardés\n\n${entries
    .map((entry) => `### ${entry.question || "Approfondissement"}\n\n${entry.answer}`)
    .join("\n\n")}\n`;
}

function markdownToPlainText(markdown) {
  return markdown
    .replace(FRAME_LINE, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1 ($2)")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function downloadZipExport({ playlistTitle, entries, receiptId, exportedAt }) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  zip.file("README.md", buildReadme(playlistTitle, entries, exportedAt));
  zip.file("manifest.json", JSON.stringify({ receiptId, exportedAt, playlist: playlistTitle, keptCount: entries.length }, null, 2));
  const folder = zip.folder("videos");
  for (const [index, video] of entries.entries()) {
    const frames = await readExportFrames(video);
    const visual = video.visual ? `video_analysis: ${JSON.stringify(video.visual)}\n` : "";
    const frontmatter = `---\ntitle: ${JSON.stringify(video.title)}\nurl: ${JSON.stringify(video.url)}\nvideo_id: ${video.videoId || video.id}\n${visual}---\n\n`;
    const noteSection = video.note.trim() ? `\n\n## Note personnelle\n\n${video.note.trim()}\n` : "\n";
    const markdown = video.fullSummary.replace(FRAME_LINE, (line, caption, filename) => frames.some((frame) => frame.filename === filename) ? line : caption);
    for (const frame of frames) folder.file(`frames/${frame.filename}`, frame.bytes);
    folder.file(`${String(index + 1).padStart(3, "0")}-${slugifyFilename(video.title)}.md`, frontmatter + markdown + noteSection + deepDiveMarkdown(video.deepDives));
  }
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
  const exportSlug = slugifyFilename(playlistTitle.split("—")[0].trim());
  downloadBlob(blob, `${exportSlug}-${entries.length}-videos.zip`);
}

async function downloadPdfExport({ playlistTitle, entries, exportedAt }) {
  const { jsPDF } = await import("jspdf");
  const document = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const footerY = 285;
  let y = 22;

  const addPage = () => {
    document.addPage();
    y = 22;
  };
  const ensureSpace = (height) => {
    if (y + height > footerY - 8) addPage();
  };
  const writeLines = (text, {
    size = 9.5,
    lineHeight = 4.8,
    bold = false,
    color = [47, 54, 65],
    after = 3,
  } = {}) => {
    document.setFont("helvetica", bold ? "bold" : "normal");
    document.setFontSize(size);
    document.setTextColor(...color);
    const lines = document.splitTextToSize(String(text || ""), contentWidth);
    for (const line of lines) {
      ensureSpace(lineHeight);
      document.text(line, margin, y);
      y += lineHeight;
    }
    y += after;
  };

  document.setFillColor(245, 248, 252);
  document.roundedRect(margin, 18, contentWidth, 54, 3, 3, "F");
  document.setTextColor(9, 105, 218);
  document.setFont("helvetica", "bold");
  document.setFontSize(9);
  document.text("TRANSCRIPT  /  EXPORT", margin + 7, 29);
  document.setTextColor(24, 25, 27);
  document.setFontSize(21);
  const titleLines = document.splitTextToSize(playlistTitle, contentWidth - 14);
  document.text(titleLines.slice(0, 3), margin + 7, 41);
  document.setTextColor(91, 101, 116);
  document.setFont("helvetica", "normal");
  document.setFontSize(10);
  document.text(`${entries.length} vidéo${entries.length > 1 ? "s" : ""} gardée${entries.length > 1 ? "s" : ""}`, margin + 7, 64);
  document.text(new Date(exportedAt).toLocaleString("fr-FR"), pageWidth - margin - 7, 64, { align: "right" });

  for (const [index, video] of entries.entries()) {
    addPage();
    document.setTextColor(9, 105, 218);
    document.setFont("helvetica", "bold");
    document.setFontSize(9);
    document.text(`FICHE ${index + 1} / ${entries.length}`, margin, y);
    y += 9;
    writeLines(video.title, { size: 17, lineHeight: 7.5, bold: true, color: [24, 25, 27], after: 2 });
    writeLines(video.local ? "Vidéo importée" : video.url, { size: 8.5, lineHeight: 4.3, color: [88, 102, 122], after: 5 });
    document.setDrawColor(220, 225, 233);
    document.line(margin, y, pageWidth - margin, y);
    y += 8;
    writeLines(markdownToPlainText(video.fullSummary), { size: 9.4, lineHeight: 4.9, after: 5 });

    for (const frame of await readExportFrames(video)) {
      const image = document.getImageProperties(frame.bytes);
      const scale = Math.min(contentWidth / image.width, 72 / image.height);
      const imageWidth = image.width * scale;
      const imageHeight = image.height * scale;
      ensureSpace(imageHeight + 16);
      writeLines(frame.caption, { size: 9, lineHeight: 4.5, bold: true, color: [51, 61, 76], after: 2 });
      document.addImage(frame.bytes, "JPEG", margin, y, imageWidth, imageHeight);
      y += imageHeight + 6;
    }

    if (video.note.trim()) {
      ensureSpace(22);
      document.setFillColor(247, 249, 252);
      document.roundedRect(margin, y, contentWidth, 10, 2, 2, "F");
      y += 7;
      writeLines("Note personnelle", { size: 11, lineHeight: 5.5, bold: true, color: [24, 25, 27], after: 3 });
      writeLines(video.note.trim(), { size: 9.2, lineHeight: 4.8, after: 5 });
    }

    if (video.deepDives.length) {
      ensureSpace(20);
      writeLines("Approfondissements IA sauvegardés", { size: 11, lineHeight: 5.5, bold: true, color: [24, 25, 27], after: 3 });
      for (const item of video.deepDives) {
        writeLines(item.question || "Approfondissement", { size: 9.8, lineHeight: 5, bold: true, color: [51, 61, 76], after: 1 });
        writeLines(markdownToPlainText(item.answer), { size: 9.2, lineHeight: 4.8, after: 4 });
      }
    }
  }

  const pageCount = document.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    document.setPage(pageNumber);
    document.setDrawColor(226, 230, 237);
    document.line(margin, footerY - 3, pageWidth - margin, footerY - 3);
    document.setTextColor(119, 127, 139);
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.text("Transcript · export local", margin, footerY + 2);
    document.text(`${pageNumber} / ${pageCount}`, pageWidth - margin, footerY + 2, { align: "right" });
  }

  const exportSlug = slugifyFilename(playlistTitle.split("—")[0].trim());
  document.save(`${exportSlug}-${entries.length}-videos.pdf`);
}

async function downloadPortableExport(format, options) {
  if (format === "zip") return downloadZipExport(options);
  if (format === "pdf") return downloadPdfExport(options);
  throw new Error("Format d'export non pris en charge.");
}

function exportIsBusy(status) {
  return status === "preparing" || status === "processing";
}

function yieldToBrowser() {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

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
              activeVideo={activeVideo}
              videoIndex={videoIndex}
              activeDecision={decisions[videoIndex]}
              hasSavedNote={Boolean(notes[activeVideo.id]?.trim())}
              hasSavedDeepDive={Boolean(deepDives[activeVideo.id]?.length)}
              totalVideos={totalVideos}
              playlist={playlist}
              progressPercent={progressPercent}
              x={x}
              rotate={rotate}
              scale={scale}
              keepTintOpacity={keepTintOpacity}
              discardTintOpacity={discardTintOpacity}
              reducedMotion={reducedMotion}
              isDeciding={isDeciding || !sessionHydrated}
              lastDecision={lastDecision}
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

function ReviewHeading({ playlist, position, totalVideos, progressPercent }) {
  const legacy = REVIEW_LAYOUT_VARIANT === "legacy";
  let status = playlist.jobStatus === "completed" ? null : playlist.sourceLabel;
  if (playlist.jobStatus === "queued" || playlist.jobStatus === "running") {
    status = playlist.visualProcessing ? "Analyse visuelle en cours" : "Analyse en cours";
    const readyCount = playlist.videos.length;
    if (readyCount) {
      const readyLabel = readyCount === 1 ? "Première fiche prête" : `${readyCount} fiches prêtes`;
      status = `${readyLabel} · ${status}`;
    }
    if (playlist.currentBatch && playlist.totalBatches > 1) {
      status += ` · Lot ${playlist.currentBatch}/${playlist.totalBatches}`;
    }
  } else if (playlist.jobStatus === "paused_quota") {
    status = "Analyse en pause · quota API";
  }

  return (
    <header className={legacy ? "page-heading" : "page-heading review-heading"}>
      <div>
        {legacy ? <p className="eyebrow">{playlist.sourceLabel} · {playlist.title}</p> : null}
        <h1>{legacy ? "Review" : playlist.name}</h1>
        {legacy || status ? <p role="status">{legacy ? "Examine chaque vidéo dès qu’elle est prête." : status}</p> : null}
      </div>
      {position ? <div className="page-progress"><span>{position} sur {totalVideos}</span><strong>{progressPercent}%</strong></div> : null}
    </header>
  );
}

function ReviewWorkspace({
  activeVideo,
  videoIndex,
  activeDecision,
  hasSavedNote,
  hasSavedDeepDive,
  totalVideos,
  playlist,
  progressPercent,
  x,
  rotate,
  scale,
  keepTintOpacity,
  discardTintOpacity,
  reducedMotion,
  isDeciding,
  lastDecision,
  onDragEnd,
  onDecide,
  onUndo,
  onOpenDetail,
}) {
  const blockThumbnailOpen = useRef(false);
  const legacy = REVIEW_LAYOUT_VARIANT === "legacy";
  const subcategories = useMemo(() => extractSubcategories(activeVideo.fullSummary), [activeVideo.fullSummary]);
  const sourceLine = (
    <div className="source-line">
      {activeVideo.local ? <VideoIcon aria-hidden="true" /> : <SiYoutube className="source-logo" aria-hidden="true" />}
      <span>{activeVideo.source}</span>
      <VideoAnalysisStatus visual={activeVideo.visual} />
    </div>
  );
  const sourceActions = Array.isArray(activeVideo.actions)
    ? activeVideo.actions.filter((action) => typeof action === "string" && action.trim())
    : [];
  const contextPanel = (
    <aside className="context-panel" aria-label="Contexte de la vidéo">
      <section>
        <div className="panel-heading"><BookmarkIcon aria-hidden="true" /><h3>À retenir</h3></div>
        <ul>{activeVideo.points.map((point, index) => <li key={index}>{point}</li>)}</ul>
      </section>
      <section className="source-actions-panel">
        <div className="panel-heading"><LightningBoltIcon aria-hidden="true" /><h3>Actions possibles</h3></div>
        {sourceActions.length ? (
          <ul className="source-action-list">{sourceActions.map((action, index) => <li key={index}>{action}</li>)}</ul>
        ) : (
          <p className="empty-source-actions">Aucune action explicite dans cette fiche.</p>
        )}
      </section>
    </aside>
  );

  const handleCardDragEnd = (event, info) => {
    onDragEnd(event, info);
    window.setTimeout(() => {
      blockThumbnailOpen.current = false;
    }, 0);
  };

  const openDetailFromThumbnail = () => {
    if (!blockThumbnailOpen.current) onOpenDetail();
  };

  const openDetailFromCard = (event) => {
    if (blockThumbnailOpen.current || event.target.closest("button, a")) return;
    onOpenDetail();
  };

  const decideFromButton = (decision) => {
    void onDecide(decision);
  };

  return (
    <div className="review-page" data-testid="review-page" data-review-layout={REVIEW_LAYOUT_VARIANT}>
      <ReviewHeading playlist={playlist} position={videoIndex + 1} totalVideos={totalVideos} progressPercent={progressPercent} />

      <div className="review-layout">
        <section className="review-column" aria-label="Vidéo à examiner">
          <div className="desktop-card-deck">
            <article className="desktop-review-card next-card" aria-hidden="true" />
            <motion.article
              key={activeVideo.id}
              className="desktop-review-card active-card"
              data-testid="active-review-card"
              drag={isDeciding ? false : "x"}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.42}
              dragMomentum={false}
              onDragStart={() => {
                blockThumbnailOpen.current = true;
              }}
              onDragEnd={handleCardDragEnd}
              onClick={openDetailFromCard}
              style={{ x, rotate: reducedMotion ? 0 : rotate, scale }}
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              whileTap={reducedMotion ? undefined : { scale: 0.994 }}
              aria-label={`${activeVideo.title}. Glisser à droite pour garder, à gauche pour écarter.`}
            >
              {legacy ? null : <div className="mobile-review-source">{sourceLine}</div>}
              <VideoThumbnail video={activeVideo} onOpen={openDetailFromThumbnail} showDuration={false} />
              <div className="card-copy">
                <div
                  className="card-reading"
                  role={legacy ? undefined : "region"}
                  aria-label={legacy ? undefined : "Résumé, points clés et actions"}
                  tabIndex={legacy ? undefined : 0}
                >
                  {sourceLine}
                  {activeDecision || hasSavedNote || hasSavedDeepDive ? (
                    <div className="review-memory" aria-label="Mémoire sauvegardée pour cette vidéo">
                      {activeDecision === "keep" ? <span data-kind="keep"><CheckCircledIcon aria-hidden="true" /> Gardée</span> : null}
                      {activeDecision === "discard" ? <span data-kind="discard"><CrossCircledIcon aria-hidden="true" /> Écartée</span> : null}
                      {hasSavedNote ? <span><FileTextIcon aria-hidden="true" /> Note enregistrée</span> : null}
                      {hasSavedDeepDive ? <span><SiGooglegemini aria-hidden="true" /> IA enregistrée</span> : null}
                    </div>
                  ) : null}
                  <h2>{activeVideo.title}</h2>
                  {subcategories.length ? (
                    <div className="card-subcategories">
                      <span className="sr-only">Sous-catégories de la fiche </span>
                      {subcategories.join(" · ")}
                    </div>
                  ) : null}
                  <p>{activeVideo.summary}</p>
                  {legacy ? null : contextPanel}
                </div>
                <button className="detail-link" type="button" onClick={onOpenDetail}>
                  Ouvrir la fiche
                  <ChevronRightIcon width="19" height="19" aria-hidden="true" />
                </button>
              </div>
              <motion.div
                className="card-swipe-layer discard-swipe-layer"
                data-testid="discard-swipe-layer"
                style={{ opacity: discardTintOpacity }}
                aria-hidden="true"
              />
              <motion.div
                className="card-swipe-layer keep-swipe-layer"
                data-testid="keep-swipe-layer"
                style={{ opacity: keepTintOpacity }}
                aria-hidden="true"
              />
            </motion.article>
          </div>

          <div className="decision-row" aria-label="Décider pour cette vidéo">
            <button
              className="decision-button discard-button"
              type="button"
              onClick={() => decideFromButton("discard")}
              disabled={isDeciding}
            >
              Écarter
            </button>
            <button className="undo-button" type="button" onClick={onUndo} disabled={!lastDecision || isDeciding}>
              <ReloadIcon aria-hidden="true" /> Annuler
            </button>
            <button
              className="decision-button keep-button"
              type="button"
              onClick={() => decideFromButton("keep")}
              disabled={isDeciding}
            >
              Garder
            </button>
          </div>
        </section>

        {legacy ? contextPanel : null}
      </div>
    </div>
  );
}

function HomeBrand({ onClick, current }) {
  return (
    <button
      className="brand-lockup"
      type="button"
      onClick={onClick}
      aria-label="Summariz, accueil"
      aria-current={current ? "page" : undefined}
    >
      <span className="brand-mark" aria-hidden="true">
        <img src={summarizLogo} alt="" draggable="false" />
      </span>
      <span className="brand-copy"><strong>Summariz</strong></span>
    </button>
  );
}

function VideoAnalysisStatus({ visual }) {
  const label = visualStatus(visual);
  return label ? <span className="visual-analysis-status" title={visual.reason}>{label}</span> : null;
}

function HomeWorkspace({
  sourceUrl, onSourceChange, sourceState, sourceJob, sourceError,
  onSubmit, onReview, onOpenApiKeys, importAvailable,
}) {
  const [fieldError, setFieldError] = useState("");
  const readyCount = sourceJob?.cards?.length || 0;
  const total = sourceJob?.total || 0;
  const completed = sourceJob?.status === "completed";
  const singleVideo = sourceJob?.kind === "video_file" || sourceJob?.kind === "youtube_video";
  const batchLabel = sourceJob?.currentBatch && sourceJob?.totalBatches
    ? ` Lot ${sourceJob.currentBatch}/${sourceJob.totalBatches} · vidéos ${sourceJob.batchStart}–${sourceJob.batchEnd}.`
    : "";
  const errorMessage = fieldError || (sourceState === "error" ? sourceError : "");

  function handleSubmit(event) {
    event.preventDefault();
    if (ANALYSIS_DISABLED || sourceState === "processing") return;
    const field = event.currentTarget.elements.namedItem("source-url");
    if (field.validity.valueMissing || field.validity.typeMismatch) {
      setFieldError(field.validity.valueMissing
        ? "Colle un lien YouTube pour lancer l’analyse."
        : "Saisis une adresse complète, par exemple https://www.youtube.com/…");
      field.focus();
      return;
    }
    setFieldError("");
    void onSubmit(sourceUrl.trim());
  }

  function handleImport(event) {
    event.preventDefault();
    if (sourceState === "processing") return;
    const files = new FormData(event.currentTarget);
    if (!files.get("transcript")?.size) files.delete("transcript");
    setFieldError("");
    void onSubmit(files);
  }

  return (
    <div className="home-page" data-testid="home-page">
      <section className="home-intro" aria-labelledby="home-title">
        <h1 id="home-title">Résume une vidéo ou une playlist YouTube</h1>
        <p>Retrouve le résumé, les points clés et les actions possibles dans une fiche.</p>

        <form className="source-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="source-url">URL YouTube</label>
          <div className="source-controls">
            <div className="source-input-wrap">
              <MagnifyingGlassIcon width="20" height="20" aria-hidden="true" />
              <input
                id="source-url"
                name="source-url"
                type="url"
                inputMode="url"
                autoComplete="url"
                required
                value={sourceUrl}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={ANALYSIS_DISABLED ? "source-availability" : errorMessage ? "source-error" : undefined}
                onChange={(event) => {
                  setFieldError("");
                  onSourceChange(event.target.value);
                }}
                placeholder="Colle ton lien YouTube"
              />
            </div>
            <button className="source-submit" type="submit" disabled={ANALYSIS_DISABLED || sourceState === "processing"} aria-busy={sourceState === "processing" || undefined}>
              {sourceState === "processing" ? "Analyse en cours…" : "Analyser"}
            </button>
          </div>
          {ANALYSIS_DISABLED ? <p className="source-availability" id="source-availability">L’analyse se lance depuis l’app sur ton Mac.</p> : null}
          {errorMessage ? (
            <p className="form-error" id="source-error" role="alert">
              <ExclamationTriangleIcon aria-hidden="true" />
              {errorMessage}
            </p>
          ) : null}
          {sourceState === "processing" ? (
            sourceJob?.id ? (
              <div className="ready-state processing-state">
                <ReloadIcon aria-hidden="true" />
                <div role="status">
                  <strong>{sourceJob.visualProcessing ? "Analyse visuelle en cours" : "Préparation de la première fiche"}</strong>
                  <span>{total ? `${total} vidéo${total > 1 ? "s" : ""} détectée${total > 1 ? "s" : ""}.${batchLabel}` : "Détection de la source…"}</span>
                </div>
                <button type="button" onClick={onReview}>Ouvrir Review</button>
              </div>
            ) : <p className="form-status" role="status">Détection de la source…</p>
          ) : null}
          {sourceState === "ready" ? (
            <div className="ready-state">
              <CheckIcon aria-hidden="true" />
              <div role="status">
                <strong>{completed ? singleVideo ? "Fiche prête" : "Playlist prête" : "Premières cartes prêtes"}</strong>
                <span>
                  {readyCount} résumé{readyCount > 1 ? "s" : ""} disponible{readyCount > 1 ? "s" : ""}
                  {total ? ` sur ${total}` : ""}.{completed ? "" : " Le reste continue automatiquement."}
                </span>
              </div>
              <button type="button" onClick={onReview}>Ouvrir Review</button>
            </div>
          ) : null}
          {sourceState === "paused" ? (
            <div className="ready-state quota-ready-state">
              <ExclamationTriangleIcon aria-hidden="true" />
              <div>
                <strong>Traitement en pause</strong>
                <span>
                  {readyCount} carte{readyCount > 1 ? "s" : ""} reste{readyCount > 1 ? "nt" : ""}
                  {" "}lisible{readyCount > 1 ? "s" : ""}. Une reprise automatique est programmée.
                </span>
              </div>
              <div className="ready-actions">
                {readyCount ? <button type="button" onClick={onReview}>Lire les cartes</button> : null}
                <button type="button" onClick={onOpenApiKeys}>Clé de secours</button>
              </div>
            </div>
          ) : null}
        </form>
        {importAvailable ? (
          <details className="source-import">
            <summary><UploadIcon aria-hidden="true" /> Importer une vidéo</summary>
            <form className="source-import-form" onSubmit={handleImport}>
              <label htmlFor="video-import">Fichier vidéo <span>64 Mio maximum</span></label>
              <input id="video-import" name="video" type="file" accept=".mp4,.mov,.m4v,.webm,.mkv" required />
              <label htmlFor="video-transcript">Transcription <span>SRT, VTT ou TXT</span></label>
              <input id="video-transcript" name="transcript" type="file" accept=".srt,.vtt,.txt" />
              <button className="primary-dialog-action" type="submit" disabled={sourceState === "processing"}>Analyser le fichier</button>
            </form>
          </details>
        ) : null}
      </section>

      <HomePreview />
    </div>
  );
}

function HomePreview() {
  const video = homeExample;
  return (
    <section className="home-preview" aria-labelledby="home-preview-label">
      <header className="home-preview-header">
        <p className="home-preview-label" id="home-preview-label">
          <SiYoutube className="source-logo" aria-hidden="true" />
          Aperçu d’une fiche
        </p>
        <a className="home-preview-source" href={video.url} target="_blank" rel="noreferrer" aria-label={`${video.author} sur YouTube`}>
          {video.author}<ExternalLinkIcon aria-hidden="true" />
        </a>
      </header>
      <div className="home-preview-layout">
        <div className="home-preview-media">
          <VideoThumbnail video={video} />
        </div>
        <div className="home-preview-content">
          <h2>{video.title}</h2>
          <p className="home-preview-summary">{video.summary}</p>
          <div className="home-preview-details">
            <div className="home-preview-section">
              <h3><BookmarkIcon width="20" height="20" aria-hidden="true" /> À retenir</h3>
              <ul>{video.points.map((point) => <li key={point}><span>{point}</span></li>)}</ul>
            </div>
            <div className="home-preview-section">
              <h3><LightningBoltIcon width="20" height="20" aria-hidden="true" /> Actions possibles</h3>
              <ul>{video.actions.map((action) => <li key={action}><span>{action}</span></li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function WaitingWorkspace({ playlist, readyCount, decidedCount, sourceError, onHome, onOpenApiKeys, onReadCards }) {
  if (!readyCount && (playlist.jobStatus === "queued" || playlist.jobStatus === "running")) {
    return (
      <div className="review-page" data-testid="waiting-page" data-review-layout={REVIEW_LAYOUT_VARIANT}>
        <ReviewHeading playlist={playlist} />
        <section className="desktop-review-card review-preparation" aria-label="Analyse de la playlist">
          <ReloadIcon width="28" height="28" aria-hidden="true" />
          <p role="status">{playlist.visualProcessing ? "Analyse visuelle en cours" : "Préparation de la première fiche"}</p>
          <span>L’analyse continue en arrière-plan.</span>
        </section>
      </div>
    );
  }

  const paused = playlist.jobStatus === "paused_quota";
  const empty = !readyCount && (playlist.jobStatus === "failed" || playlist.jobStatus === "completed");

  return (
    <div className="completion-page waiting-page" data-testid="waiting-page">
      <section className="completion-card waiting-card">
        <span className={`completion-mark ${paused ? "warning-mark" : ""}`}>{paused ? <ExclamationTriangleIcon width="28" height="28" aria-hidden="true" /> : <ReloadIcon width="28" height="28" aria-hidden="true" />}</span>
        <p className="eyebrow">{paused ? "Quota API atteint" : playlist.name}</p>
        {empty ? (
          <>
            <h1>Aucune fiche disponible</h1>
            <p>{sourceError || "L’analyse n’a produit aucune fiche pour cette playlist."}</p>
          </>
        ) : (
          <>
            <h1>{paused ? "Analyse en pause" : "Les prochaines cartes arrivent"}</h1>
            <p>{readyCount ? `${decidedCount} carte${decidedCount > 1 ? "s" : ""} déjà enregistrée${decidedCount > 1 ? "s" : ""}. ` : ""}{paused ? "La préparation reprend quand la clé redevient utilisable ou après l’ajout d’une clé de secours." : "Tu peux quitter cet écran, l’analyse continue en arrière-plan."}</p>
          </>
        )}
        <div className="dialog-actions">{readyCount ? <button type="button" onClick={onReadCards}>Relire les cartes</button> : <button type="button" onClick={onHome}>Nouvelle source</button>}{paused ? <button className="primary-dialog-action" type="button" onClick={onOpenApiKeys}>Ajouter une clé de secours</button> : null}</div>
      </section>
    </div>
  );
}

function LocalMaxiBrainAction({ exporting, onExport }) {
  return (
    <button className="export-option owner-export" type="button" onClick={() => void onExport("maxi-brain")} disabled={exporting}>
      <span className="export-icon maxi-brain-line-icon"><Upload animateOnHover size={32} aria-hidden="true" /></span>
      <span><strong>Envoyer vers Maxi Brain</strong><small>Fiches gardées et notes</small></span>
      <ChevronRightIcon aria-hidden="true" />
    </button>
  );
}

function CompletionWorkspace({ keptCount, discardedCount, totalVideos, maxiBrainAction, exportState, onExport, onUndo }) {
  const exporting = exportIsBusy(exportState.status);
  const noSelection = keptCount === 0;

  return (
    <div className="completion-page" data-testid="completion-page">
      <header className="page-heading completion-heading">
        <div><p className="eyebrow">Review terminée</p><h1>Choisir la sortie</h1><p>Les décisions sont enregistrées. Rien n'est nettoyé avant la confirmation de l'export.</p></div>
        <span className="completion-mark"><CheckCircledIcon width="30" height="30" aria-hidden="true" /></span>
      </header>

      <section className="completion-card" aria-labelledby="completion-title">
        <div className="completion-summary">
          <div><span>Vidéos traitées</span><strong>{totalVideos}</strong></div>
          <div><span>Gardées</span><strong className="positive-number">{keptCount}</strong></div>
          <div><span>Écartées</span><strong>{discardedCount}</strong></div>
        </div>

        <div className="completion-copy">
          <p className="eyebrow">Destination</p>
          <h2 id="completion-title">Que veux-tu recevoir ?</h2>
          <p>Le ZIP Markdown est le format portable recommandé. Le PDF est pensé pour la lecture et le partage.</p>
        </div>

        {noSelection ? (
          <div className="empty-selection">
            <ArchiveIcon width="24" height="24" aria-hidden="true" />
            <div><strong>Aucune vidéo gardée</strong><span>Tu peux terminer sans créer de fichier.</span></div>
            <button type="button" onClick={() => void onExport("none")} disabled={exporting}>Terminer sans export</button>
          </div>
        ) : (
          <div className="export-options">
            <button className="export-option primary-export" type="button" onClick={() => void onExport("zip")} disabled={exporting}>
              <span className="export-icon"><DownloadIcon width="22" height="22" aria-hidden="true" /></span>
              <span><strong>ZIP Markdown</strong><small>README, manifeste et un fichier par vidéo</small></span>
              <span className="recommended-chip">Recommandé</span>
              <ChevronRightIcon aria-hidden="true" />
            </button>
            <button className="export-option" type="button" onClick={() => void onExport("pdf")} disabled={exporting}>
              <span className="export-icon"><ReaderIcon width="22" height="22" aria-hidden="true" /></span>
              <span><strong>PDF propre</strong><small>Un document lisible, prêt à partager</small></span>
              <ChevronRightIcon aria-hidden="true" />
            </button>
            {maxiBrainAction}
          </div>
        )}

        {exportState.status !== "idle" ? (
          <p className={`export-feedback ${exportState.status}`} role="status">
            {exportState.status === "error" ? <ExclamationTriangleIcon aria-hidden="true" /> : <ReloadIcon aria-hidden="true" />}
            {exportState.message}
          </p>
        ) : null}

        <button className="completion-undo" type="button" onClick={onUndo} disabled={exporting}>
          <ArrowLeftIcon aria-hidden="true" /> Revenir à la dernière vidéo
        </button>
      </section>
    </div>
  );
}

function FinalizedWorkspace({ onHistory, onHome, maxiBrainAction }) {
  return (
    <div className="completion-page" data-testid="finalized-page">
      <section className="finalized-card">
        <span className="completion-mark completion-medallion"><Check animate animateOnHover size={76} aria-hidden="true" /></span>
        <p className="eyebrow">Export confirmé</p>
        <h1>Playlist archivée</h1>
        <p>Le reçu est disponible dans History. Les fichiers exportés restent indépendants de l'entrée d'historique.</p>
        <div><button type="button" onClick={onHistory}>Ouvrir History</button><button type="button" onClick={onHome}>Nouvelle source</button></div>
      </section>
      {maxiBrainAction ? <div className="archived-export">{maxiBrainAction}</div> : null}
    </div>
  );
}

function VideoThumbnail({ video, onOpen, showDuration = true }) {
  const thumbnailKey = `${video.id}:${video.thumbnail ?? ""}`;
  const [thumbnailState, setThumbnailState] = useState({ key: "", source: null, failed: false });
  const currentThumbnailState = thumbnailState.key === thumbnailKey
    ? thumbnailState
    : { source: video.thumbnail, failed: false };

  const content = (
    <div className="thumbnail-wrap">
      {currentThumbnailState.source && !currentThumbnailState.failed ? (
        <img
          className="thumbnail-main"
          src={currentThumbnailState.source}
          alt={video.local ? `Capture de ${video.title}` : `Miniature YouTube de ${video.title}`}
          draggable="false"
          onError={() => {
            const fallback = currentThumbnailState.source?.replace(/\/maxresdefault\.jpg$/i, "/hqdefault.jpg");
            if (fallback && fallback !== currentThumbnailState.source) {
              setThumbnailState({ key: thumbnailKey, source: fallback, failed: false });
            } else {
              setThumbnailState({ key: thumbnailKey, source: null, failed: true });
            }
          }}
        />
      ) : (
        <div className="thumbnail-unavailable" role="img" aria-label={video.local ? "Capture vidéo indisponible" : "Miniature YouTube indisponible"}>
          <VideoIcon width="30" height="30" aria-hidden="true" />
          <span>Miniature indisponible</span>
        </div>
      )}
      {showDuration && video.duration ? <span className="duration">{video.duration}</span> : null}
    </div>
  );

  if (!onOpen) return content;

  return (
    <button
      className="thumbnail-button"
      type="button"
      onClick={onOpen}
      aria-label={`Ouvrir la fiche de ${video.title}`}
      title="Ouvrir la fiche"
    >
      {content}
    </button>
  );
}

function IconTile({ icon: Icon, tone = "neutral", className = "", size = 18 }) {
  return (
    <span className={`ui-icon-tile ${tone}${className ? ` ${className}` : ""}`} aria-hidden="true">
      <Icon width={size} height={size} />
    </span>
  );
}

function HistoryWorkspace({ activeEntry, entries, onOpen, onReview, onClearHistory, onRemoveEntries }) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    const availableIds = new Set(entries.map((entry) => entry.id));
    setSelectedIds((current) => current.filter((id) => availableIds.has(id)));
    if (!entries.length) setEditing(false);
  }, [entries]);

  const clearHistory = () => {
    onClearHistory();
    setConfirmClear(false);
    setEditing(false);
    setSelectedIds([]);
  };

  const toggleEditing = () => {
    setEditing((current) => !current);
    setConfirmClear(false);
    setSelectedIds([]);
  };

  const toggleEntry = (entryId) => {
    setSelectedIds((current) => current.includes(entryId)
      ? current.filter((id) => id !== entryId)
      : [...current, entryId]);
  };

  const toggleAll = () => {
    setSelectedIds((current) => current.length === entries.length ? [] : entries.map((entry) => entry.id));
  };

  const removeSelected = () => {
    onRemoveEntries(selectedIds);
    setSelectedIds([]);
    setEditing(false);
  };

  return (
    <div className="simple-page history-page" data-testid="history-page">
      <header className="page-heading"><div><p className="eyebrow">Bibliothèque locale</p><h1>History</h1><p>Retrouve tes exports récents et ouvre leur reçu.</p></div></header>

      {activeEntry ? (
        <section className="history-section" aria-labelledby="active-history-title">
          <div className="history-section-heading"><div><p className="eyebrow">En cours</p><h2 id="active-history-title">Session active</h2></div><button type="button" onClick={onReview}>Reprendre Review</button></div>
          <HistoryTable entries={[activeEntry]} onOpen={onOpen} />
        </section>
      ) : null}

      <section className="history-section history-library" aria-labelledby="finished-history-title">
        <div className="history-section-heading">
          <div>
            <p className="eyebrow">Exports confirmés</p>
            <h2 id="finished-history-title">Terminés</h2>
            <p className="history-retention-note">Les 30 reçus les plus récents sur cet appareil.</p>
          </div>
          <div className="history-heading-actions">
            <span className="history-count" aria-label={`${entries.length} reçus sur ${HISTORY_LIMIT} maximum`}>{entries.length} sur {HISTORY_LIMIT}</span>
            {entries.length ? (
              <button className="history-edit-button" type="button" onClick={toggleEditing} aria-pressed={editing}>
                {editing ? <Cross1Icon aria-hidden="true" /> : <Pencil2Icon aria-hidden="true" />}
                {editing ? "Terminer" : "Modifier"}
              </button>
            ) : null}
          </div>
        </div>
        {editing ? (
          <div className="history-selection-bar" role="toolbar" aria-label="Modifier History">
            <button type="button" onClick={toggleAll}>
              <CheckIcon aria-hidden="true" />
              {selectedIds.length === entries.length ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
            <span>{selectedIds.length ? `${selectedIds.length} sélectionné${selectedIds.length > 1 ? "s" : ""}` : "Sélectionne un ou plusieurs reçus"}</span>
            <div>
              <button className="history-remove-selected" type="button" onClick={removeSelected} disabled={!selectedIds.length}>
                <TrashIcon aria-hidden="true" /> Retirer{selectedIds.length ? ` (${selectedIds.length})` : ""}
              </button>
              <button className="history-clear-all" type="button" onClick={() => setConfirmClear(true)}>Tout vider</button>
            </div>
          </div>
        ) : null}
        {confirmClear ? (
          <div className="history-clear-confirmation" role="alert">
            <InfoCircledIcon aria-hidden="true" />
            <div>
              <strong>Vider History sur cet appareil ?</strong>
              <span>Les contenus Maxi Brain, PDF/ZIP, résumés, notes et sources restent intacts.</span>
            </div>
            <div>
              <button type="button" onClick={() => setConfirmClear(false)}>Annuler</button>
              <button className="danger-button" type="button" onClick={clearHistory}>Vider History</button>
            </div>
          </div>
        ) : null}
        {entries.length > 0 ? (
          <HistoryTable
            entries={entries}
            onOpen={onOpen}
            selecting={editing}
            selectedIds={selectedIds}
            onToggle={toggleEntry}
            onRemove={(entryId) => onRemoveEntries([entryId])}
          />
        ) : (
          <div className="history-empty"><ArchiveIcon width="26" height="26" aria-hidden="true" /><strong>Aucun export terminé</strong><span>La première entrée apparaîtra après la fin de Review.</span></div>
        )}
      </section>
    </div>
  );
}

function HistoryTable({ entries, onOpen, selecting = false, selectedIds = [], onToggle, onRemove }) {
  const [openMenuId, setOpenMenuId] = useState(null);

  useEffect(() => {
    if (!openMenuId) return undefined;
    const closeMenu = (event) => {
      if (!event.target.closest(".history-row-actions")) setOpenMenuId(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenuId]);

  useEffect(() => setOpenMenuId(null), [selecting]);

  return (
    <div className={`history-table${selecting ? " is-selecting" : ""}`} aria-label="Historique des traitements">
      <div className="history-head" aria-hidden="true"><span>Source</span><span>Vidéos</span><span>Gardées</span><span>Statut</span><span /></div>
      {entries.map((entry) => {
        const selected = selectedIds.includes(entry.id);
        const activateRow = () => selecting ? onToggle?.(entry.id) : onOpen(entry.id);
        return (
        <div className={`history-item${selected ? " is-selected" : ""}`} key={entry.id}>
          <button className="history-row-main" type="button" onClick={activateRow} aria-label={selecting ? `${selected ? "Désélectionner" : "Sélectionner"} ${entry.sourceTitle}` : `Consulter ${entry.sourceTitle}`}>
            {selecting ? <span className="history-checkbox" data-selected={selected}>{selected ? <CheckIcon aria-hidden="true" /> : null}</span> : null}
            <IconTile icon={entry.active ? ReloadIcon : ReaderIcon} tone={entry.active ? "blue" : "neutral"} className="history-source-icon" />
            <span className="history-source-copy"><strong>{entry.sourceTitle}</strong><span>{entry.finishedAt ? new Date(entry.finishedAt).toLocaleString("fr-FR") : `${entry.videoCount - (entry.decisions || []).filter((item) => item.decision).length} à examiner`}</span></span>
          </button>
          <span>{entry.videoCount}</span>
          <span>{entry.keptCount}</span>
          <span className={`status-chip ${entry.active ? "active-status" : ""}`}>{entry.active ? <ReloadIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}{entry.finalStatus}</span>
          <div className="history-row-actions">
            {entry.active || !onRemove ? (
              <button type="button" onClick={() => onOpen(entry.id)} aria-label={`Ouvrir les détails de ${entry.sourceTitle}`}><ChevronRightIcon aria-hidden="true" /></button>
            ) : selecting ? (
              null
            ) : (
              <>
                <button type="button" aria-label={`Actions pour ${entry.sourceTitle}`} aria-haspopup="menu" aria-expanded={openMenuId === entry.id} onClick={() => setOpenMenuId((current) => current === entry.id ? null : entry.id)}><DotsHorizontalIcon aria-hidden="true" /></button>
                {openMenuId === entry.id ? (
                  <div className="history-row-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onOpen(entry.id); }}><ReaderIcon aria-hidden="true" /> Ouvrir le reçu</button>
                    <button className="danger" type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onRemove(entry.id); }}><TrashIcon aria-hidden="true" /> Retirer de History</button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      );})}
    </div>
  );
}

function HistoryDetailDialog({ entry, maxiBrainAction, onClose, onReview, onDelete, onExport, exportState }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const kept = (entry.decisions || []).filter((item) => item.decision === "keep");
  const discarded = (entry.decisions || []).filter((item) => item.decision === "discard");
  const exporting = exportState.status === "exporting";

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog history-dialog" role="dialog" aria-modal="true" aria-labelledby="history-detail-title">
        <header><div><p className="eyebrow">{entry.active ? "Session active" : "Reçu d'export"}</p><h2 id="history-detail-title">{entry.sourceTitle}</h2></div><button className="icon-button history-close-button" type="button" onClick={onClose} aria-label="Fermer"><Cross1Icon width="16" height="16" /></button></header>

        <div className="history-detail-stats">
          <div><IconTile icon={CardStackIcon} /><span>Total</span><strong>{entry.videoCount}</strong></div>
          <div><IconTile icon={BookmarkIcon} tone="green" /><span>Gardées</span><strong>{entry.keptCount}</strong></div>
          <div><IconTile icon={Cross1Icon} tone="red" /><span>Écartées</span><strong>{entry.discardedCount}</strong></div>
          <div><IconTile icon={ExclamationTriangleIcon} tone="amber" /><span>Échec</span><strong>{entry.failedCount}</strong></div>
        </div>

        <dl className="history-receipt">
          <div><dt>Statut</dt><dd>{entry.finalStatus}</dd></div>
          <div><dt>Export</dt><dd>{entry.exportStatus}</dd></div>
          <div><dt>Destination</dt><dd>{entry.destination || "Pas encore choisie"}</dd></div>
          {entry.finishedAt ? <div><dt>Terminé le</dt><dd>{new Date(entry.finishedAt).toLocaleString("fr-FR")}</dd></div> : null}
          {entry.lastDownloadedAt ? <div><dt>Dernière copie</dt><dd>{entry.lastDownloadedFormat === "pdf" ? "PDF" : "ZIP"} · {new Date(entry.lastDownloadedAt).toLocaleString("fr-FR")}</dd></div> : null}
        </dl>

        <div className="decision-audit">
          <section><h3>Gardées · {kept.length}</h3>{kept.length ? <ul>{kept.slice(0, 6).map((item) => <li key={item.id}>{item.title}</li>)}</ul> : <p>Aucune vidéo gardée.</p>}</section>
          <section><h3>Écartées · {discarded.length}</h3>{discarded.length ? <ul>{discarded.slice(0, 6).map((item) => <li key={item.id}>{item.title}</li>)}</ul> : <p>Aucune vidéo écartée.</p>}</section>
        </div>

        {!entry.active && kept.length ? (
          <section className="receipt-export-panel" aria-labelledby="receipt-export-title">
            <header>
              <IconTile icon={DownloadIcon} tone="blue" size={19} />
              <div><h3 id="receipt-export-title">Télécharger une nouvelle copie</h3><p>Choisis PDF ou ZIP sans modifier la destination d’origine ni les données déjà envoyées à Maxi Brain.</p></div>
            </header>
            <div className="receipt-export-actions">
              <button type="button" onClick={() => onExport("pdf")} disabled={exporting} data-format="pdf">
                <IconTile icon={ReaderIcon} tone="blue" />
                <span><strong>PDF propre</strong><small>Lecture et partage</small></span>
                <DownloadIcon aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onExport("zip")} disabled={exporting} data-format="zip">
                <IconTile icon={FileTextIcon} />
                <span><strong>ZIP Markdown</strong><small>Archive portable</small></span>
                <DownloadIcon aria-hidden="true" />
              </button>
            </div>
            {exportState.status !== "idle" ? <p className={`receipt-export-feedback ${exportState.status}`} role="status">{exportState.status === "error" ? <ExclamationTriangleIcon aria-hidden="true" /> : exportState.status === "exporting" ? <ReloadIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}{exportState.message}</p> : null}
          </section>
        ) : null}

        {maxiBrainAction ? <div className="history-export">{maxiBrainAction}</div> : null}

        {entry.active ? (
          <button className="history-primary-action" type="button" onClick={onReview}>Reprendre Review</button>
        ) : confirmDelete ? (
          <div className="delete-confirmation" role="alert">
            <div><strong>Retirer ce reçu de cet appareil ?</strong><span>Maxi Brain, les PDF/ZIP téléchargés, les résumés, notes, transcripts et sources resteront intacts.</span></div>
            <div><button type="button" onClick={() => setConfirmDelete(false)}>Annuler</button><button className="danger-button" type="button" onClick={() => onDelete(entry.id)}>Retirer</button></div>
          </div>
        ) : (
          <button className="remove-history-action" type="button" onClick={() => setConfirmDelete(true)}><TrashIcon aria-hidden="true" /> Retirer de l'historique</button>
        )}
      </section>
    </div>
  );
}

function DetailDialog({
  video,
  tab,
  setTab,
  note,
  onNoteChange,
  savedDeepDives,
  onDeepDiveSaved,
  saveState,
  geminiAvailable,
  geminiConfigured,
  onOpenApiKeys,
  onQuotaReached,
  onAnnounce,
  onClose,
  onSwipeDecision,
  isDeciding,
  reducedMotion,
}) {
  const detailSwipe = useRef(null);
  const detailSwipeTimer = useRef(null);
  const detailScrollRef = useRef(null);
  const suppressDetailClick = useRef(false);
  const [readingStarted, setReadingStarted] = useState(false);
  const [selectedExcerpt, setSelectedExcerpt] = useState("");
  const [question, setQuestion] = useState("");
  const [mobileNoteOpen, setMobileNoteOpen] = useState(false);
  const [conversation, setConversation] = useState(savedDeepDives);
  const [aiState, setAiState] = useState({ status: "idle", error: "", pendingQuestion: "" });
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swipeDirection, setSwipeDirection] = useState(null);
  const [swipeDragging, setSwipeDragging] = useState(false);

  useEffect(() => {
    setReadingStarted(false);
    setSelectedExcerpt("");
    setQuestion("");
    setMobileNoteOpen(false);
    setAiState({ status: "idle", error: "", pendingQuestion: "" });
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  }, [video.id]);

  useEffect(() => () => window.clearTimeout(detailSwipeTimer.current), []);

  useEffect(() => {
    setConversation(savedDeepDives);
  }, [savedDeepDives]);

  const startReading = (event) => {
    if (event.currentTarget.scrollTop > 0) setReadingStarted(true);
  };

  const captureSelection = (event) => {
    const selection = window.getSelection();
    const text = selection?.toString().replace(/\s+/g, " ").trim() || "";
    if (!text || text.length < 8 || !selection?.anchorNode || !event.currentTarget.contains(selection.anchorNode)) return;
    setSelectedExcerpt(text.slice(0, 4_000));
    setMobileNoteOpen(true);
    onAnnounce("Passage sélectionné pour l'approfondissement.");
  };

  const promptForExternalChat = () => {
    const context = selectedExcerpt || conversation.at(-1)?.excerpt || video.summary;
    const userQuestion = question.trim() || (conversation.length
      ? "Poursuis cette conversation et indique ce qui mérite une vérification supplémentaire."
      : "Approfondis ce passage, explique les mécanismes et indique ce qui doit être vérifié.");
    const existingConversation = conversation
      .slice(-8)
      .map((entry, index) => `Tour ${index + 1}\nUtilisateur : ${entry.question}\n${entry.model || "Gemini"} : ${entry.answer}`)
      .join("\n\n")
      .slice(0, 12_000);
    const conversationContext = existingConversation
      ? `\n\nConversation déjà menée avec Gemini :\n${existingConversation}\n\nReprends cette conversation, vérifie sa logique, complète ce qui manque et signale clairement tout désaccord.`
      : "";
    return `Je travaille sur cette vidéo : ${video.title}\nSource : ${video.url}\n\nPassage de référence :\n${context}\n\nNouvelle question :\n${userQuestion}${conversationContext}\n\nRéponds en séparant les faits présents dans la source, les éléments issus de la conversation IA, tes propres inférences et les points qui nécessitent une vérification externe.`;
  };

  const askGemini = async (event) => {
    event?.preventDefault();
    if (!geminiAvailable || aiState.status === "loading") return;
    if (!geminiConfigured) {
      onOpenApiKeys("first-use");
      return;
    }
    const nextQuestion = question.trim() || (conversation.length
      ? "Peux-tu préciser le point précédent et indiquer comment le vérifier ?"
      : "Approfondis ce passage, explique les mécanismes et indique ce qui doit être vérifié.");
    const excerpt = selectedExcerpt || conversation.at(-1)?.excerpt || video.summary;
    const history = conversation.slice(-10).flatMap((entry) => [
      { role: "user", content: entry.question },
      { role: "assistant", content: entry.answer },
    ]);
    setAiState({ status: "loading", error: "", pendingQuestion: nextQuestion });
    try {
      const response = await fetch("/api/ai/deep-dive", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          title: video.title,
          url: video.url,
          excerpt,
          summary: conversation.length ? video.summary.slice(0, 6_000) : video.fullSummary.slice(0, 40_000),
          question: nextQuestion,
          history,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (payload.code === "GEMINI_KEY_REQUIRED") {
        onOpenApiKeys("first-use");
        setAiState({ status: "idle", error: "", pendingQuestion: "" });
        return;
      }
      if (payload.code === "GEMINI_QUOTA_EXHAUSTED") {
        onQuotaReached();
        setAiState({ status: "idle", error: "", pendingQuestion: "" });
        return;
      }
      if (!response.ok) throw new Error(payload.error || "Gemini n'a pas pu répondre.");
      const savedEntry = {
        answer: payload.answer,
        model: payload.model || "Gemini",
        question: nextQuestion,
        excerpt,
        createdAt: new Date().toISOString(),
        turn: conversation.length + 1,
      };
      setConversation((current) => [...current, savedEntry].slice(-50));
      onDeepDiveSaved(savedEntry);
      setQuestion("");
      setAiState({ status: "success", error: "", pendingQuestion: "" });
      onAnnounce("Réponse Gemini ajoutée à la conversation et sauvegardée automatiquement.");
    } catch (error) {
      setAiState({
        status: "error",
        error: error instanceof Error ? error.message : "Gemini est indisponible.",
        pendingQuestion: nextQuestion,
      });
    }
  };

  const openChatGpt = async () => {
    const prompt = promptForExternalChat();
    window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer");
    try {
      await navigator.clipboard.writeText(prompt);
      onAnnounce("Prompt copié. Colle-le dans ChatGPT.");
    } catch {
      onAnnounce("ChatGPT est ouvert. La copie automatique du prompt a échoué.");
    }
  };

  const addAiToNote = (entry) => {
    if (!entry?.answer) return;
    const quote = entry.excerpt ? `> ${entry.excerpt.replace(/\n/g, "\n> ")}\n\n` : "";
    const block = `## Approfondissement IA\n\n**Question :** ${entry.question}\n\n${quote}${entry.answer}\n\n_Source : ${entry.model || "Gemini"} · à vérifier avant usage._`;
    onNoteChange([note.trim(), block].filter(Boolean).join("\n\n"));
    onAnnounce("Réponse IA ajoutée à la Note.");
  };

  const copyAiAnswer = async (answer) => {
    try {
      await navigator.clipboard.writeText(answer);
      onAnnounce("Réponse IA copiée.");
    } catch {
      onAnnounce("La copie de la réponse IA a échoué.");
    }
  };

  const commitDetailDecision = useCallback((decision) => {
    if (isDeciding || detailSwipeTimer.current) return;
    detailSwipe.current = null;
    setSwipeDragging(false);
    setSwipeDirection(decision);
    setSwipeOffset((decision === "keep" ? 1 : -1) * Math.min(window.innerWidth * 0.72, 760));
    onAnnounce(`${video.title} — ${decision === "keep" ? "gardée" : "écartée"} depuis la fiche.`);
    detailSwipeTimer.current = window.setTimeout(() => {
      detailSwipeTimer.current = null;
      onSwipeDecision(decision);
      setSwipeOffset(0);
      setSwipeDirection(null);
    }, reducedMotion ? 0 : 300);
  }, [isDeciding, onAnnounce, onSwipeDecision, reducedMotion, video.title]);

  useEffect(() => {
    const handleDetailKeyDown = (event) => {
      if (isDeciding || detailSwipeTimer.current || event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("button, a, input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const scrollArea = target?.closest(".note-panel-body") ?? detailScrollRef.current;
        scrollArea?.scrollBy({
          top: event.key === "ArrowDown" ? 72 : -72,
          behavior: reducedMotion ? "auto" : "smooth",
        });
        return;
      }
      if (event.repeat) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        commitDetailDecision(event.key === "ArrowRight" ? "keep" : "discard");
      }
    };
    window.addEventListener("keydown", handleDetailKeyDown);
    return () => window.removeEventListener("keydown", handleDetailKeyDown);
  }, [commitDetailDecision, isDeciding, reducedMotion]);

  const startDetailSwipe = (event) => {
    if (isDeciding || detailSwipeTimer.current || !event.isPrimary || event.button > 0) return;
    const selection = window.getSelection();
    const pointerTarget = event.target instanceof Element ? event.target : null;
    const selectionTarget = pointerTarget && !pointerTarget.closest(".reading-header")
      ? pointerTarget.closest("input, textarea, [contenteditable='true'], .selectable-summary, .transcript-placeholder, .chat-message, .selected-excerpt, p, li, blockquote, pre, code, h1, h2, h3, h4, td, th")
      : null;
    suppressDetailClick.current = false;
    detailSwipe.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      selectionTarget,
      initialSelection: selection?.toString() || "",
      initialInputSelection: selectionTarget instanceof HTMLInputElement || selectionTarget instanceof HTMLTextAreaElement
        ? `${selectionTarget.selectionStart}:${selectionTarget.selectionEnd}`
        : null,
      lock: "pending",
    };
  };

  const selectionChangedDuringGesture = (swipe, root) => {
    const target = swipe.selectionTarget;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return `${target.selectionStart}:${target.selectionEnd}` !== swipe.initialInputSelection
        && target.selectionStart !== target.selectionEnd;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.anchorNode) return false;
    const selectionInsideDialog = root.contains(selection.anchorNode)
      || (selection.focusNode ? root.contains(selection.focusNode) : false);
    return selectionInsideDialog && selection.toString() !== swipe.initialSelection;
  };

  const lockDetailSelection = () => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.lock === "horizontal") return;
    swipe.lock = "selection";
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const moveDetailSwipe = (event) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId || swipe.lock === "vertical" || swipe.lock === "selection") return;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    if (swipe.lock === "pending") {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 10) return;
      const absoluteX = Math.abs(deltaX);
      const absoluteY = Math.abs(deltaY);
      if (absoluteY >= absoluteX * 1.12) {
        swipe.lock = "vertical";
        return;
      }

      const elapsed = Math.max(performance.now() - swipe.startedAt, 1);
      const horizontalIntent = absoluteX > absoluteY * 1.35;
      const averageVelocity = absoluteX / elapsed;
      const fastTextFlick = swipe.pointerType === "touch"
        ? horizontalIntent && absoluteX >= 18 && elapsed <= 260
        : horizontalIntent && absoluteX >= 34 && elapsed <= 180 && averageVelocity >= 0.62;

      if (swipe.selectionTarget && !fastTextFlick) {
        if (selectionChangedDuringGesture(swipe, event.currentTarget)) {
          lockDetailSelection();
          return;
        }
        if (elapsed < 180 || absoluteX < 52) return;
        if (!horizontalIntent) return;
      }

      swipe.lock = "horizontal";
      suppressDetailClick.current = true;
      window.getSelection()?.removeAllRanges();
      setSwipeDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    event.preventDefault();
    const maximum = Math.min(window.innerWidth * 0.42, 320);
    setSwipeOffset(Math.max(-maximum, Math.min(maximum, deltaX)));
    setSwipeDirection(deltaX > 0 ? "keep" : "discard");
  };

  const finishDetailSwipe = (event) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    detailSwipe.current = null;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    const threshold = Math.min(120, window.innerWidth * 0.22);
    const shouldDecide = swipe.lock === "horizontal"
      && Math.abs(deltaX) >= threshold
      && Math.abs(deltaX) > Math.abs(deltaY) * 1.25;
    setSwipeDragging(false);

    if (!shouldDecide) {
      setSwipeOffset(0);
      setSwipeDirection(null);
      return;
    }

    commitDetailDecision(deltaX > 0 ? "keep" : "discard");
  };

  const cancelDetailSwipe = () => {
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const suppressClickAfterDetailSwipe = (event) => {
    if (!suppressDetailClick.current) return;
    suppressDetailClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const swipeRotation = Math.max(-7, Math.min(7, swipeOffset / 20));
  const swipeTintOpacity = Math.min(0.72, Math.abs(swipeOffset) / 320 * 0.72);

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section
        className="detail-dialog reading-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        data-workspace-open={mobileNoteOpen}
        data-swiping={swipeDragging}
        data-swipe-direction={swipeDirection || undefined}
        style={{
          "--detail-swipe-x": `${swipeOffset}px`,
          "--detail-swipe-rotate": `${swipeRotation}deg`,
        }}
        onPointerDown={startDetailSwipe}
        onPointerMove={moveDetailSwipe}
        onPointerUp={finishDetailSwipe}
        onPointerCancel={cancelDetailSwipe}
        onClickCapture={suppressClickAfterDetailSwipe}
      >
        <div
          className={`detail-swipe-layer${swipeDirection ? ` ${swipeDirection}` : ""}`}
          style={{ opacity: swipeTintOpacity }}
          aria-hidden="true"
        />
        <div
          className="reading-dialog-scroll"
          ref={detailScrollRef}
          onScroll={tab === "summary" && !readingStarted ? startReading : undefined}
        >
          <div className="reading-layout">
            <div className="reading-main">
              <header className="reading-header">
                <h1 id="detail-title">{video.title}</h1>
                <button className="reading-close" type="button" onClick={onClose} aria-label="Fermer">
                  <Cross1Icon width="16" height="16" aria-hidden="true" />
                </button>
              </header>
              <div className="detail-tabs" role="tablist" aria-label="Contenu de la vidéo">
                {[{ id: "summary", label: "Résumé complet" }, { id: "transcript", label: "Transcript" }].map((item) => (
                  <button key={item.id} id={`reading-tab-${item.id}`} type="button" role="tab" aria-controls="reading-tabpanel" aria-selected={tab === item.id} onClick={() => setTab(item.id)}>{item.label}</button>
                ))}
              </div>
              <div className="detail-content" id="reading-tabpanel" role="tabpanel" aria-labelledby={`reading-tab-${tab}`}>
                {tab === "summary" ? (
                  <article
                    className="long-summary selectable-summary"
                    data-reading-started={readingStarted || undefined}
                    onMouseUp={captureSelection}
                    onKeyUp={captureSelection}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm, remarkReadingSummary]} components={{ img: (image) => renderEvidenceImage(video, image) }}>{video.fullSummary}</ReactMarkdown>
                  </article>
                ) : null}
                {tab === "transcript" ? (
                  <>
                    <h3>Transcript</h3>
                    {video.local ? <p className="transcript-placeholder">La transcription de cette vidéo importée reste accessible depuis ton fichier source.</p> : (
                      <>
                        <p className="transcript-placeholder">L'extrait textuel n'est pas chargé dans ce prototype visuel. La version finale reprendra le transcript canonique local quand il est disponible.</p>
                        <a className="youtube-link" href={video.url} target="_blank" rel="noreferrer"><ExternalLinkIcon aria-hidden="true" /> Ouvrir la vidéo source</a>
                      </>
                    )}
                  </>
                ) : null}
              </div>
            </div>

            <button className="mobile-note-toggle" type="button" aria-controls="reading-workspace" aria-expanded={mobileNoteOpen} onClick={() => setMobileNoteOpen(true)}><ChatBubbleIcon aria-hidden="true" /> Espace de travail{note.trim() ? <span /> : null}</button>
            <NoteAssistantPanel
              note={note}
              onNoteChange={onNoteChange}
              saveState={saveState}
              selectedExcerpt={selectedExcerpt}
              onClearSelection={() => setSelectedExcerpt("")}
              question={question}
              onQuestionChange={setQuestion}
              aiState={aiState}
              conversation={conversation}
              geminiAvailable={geminiAvailable}
              geminiConfigured={geminiConfigured}
              onAskGemini={askGemini}
              onOpenChatGpt={() => void openChatGpt()}
              onAddAiToNote={addAiToNote}
              onCopyAi={(answer) => void copyAiAnswer(answer)}
              onCloseReading={onClose}
              mobileOpen={mobileNoteOpen}
              onMobileClose={() => setMobileNoteOpen(false)}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function NoteAssistantPanel({
  note,
  onNoteChange,
  saveState,
  selectedExcerpt,
  onClearSelection,
  question,
  onQuestionChange,
  aiState,
  conversation,
  geminiAvailable,
  geminiConfigured,
  onAskGemini,
  onOpenChatGpt,
  onAddAiToNote,
  onCopyAi,
  onCloseReading,
  mobileOpen,
  onMobileClose,
}) {
  const panelBodyRef = useRef(null);

  useEffect(() => {
    if (aiState.status === "loading" || aiState.status === "success") {
      const body = panelBodyRef.current;
      body.scrollTop = body.scrollHeight;
    }
  }, [aiState.status]);

  return (
    <aside className="note-assistant-panel" id="reading-workspace" data-mobile-open={mobileOpen} aria-labelledby="reading-workspace-title">
      <header className="note-panel-header">
        <h3 id="reading-workspace-title">Espace de travail</h3>
        <button className="reading-close" type="button" onClick={onCloseReading} aria-label="Fermer">
          <Cross1Icon width="16" height="16" aria-hidden="true" />
        </button>
        <button className="mobile-note-close" type="button" onClick={onMobileClose} aria-label="Fermer l’espace de travail"><Cross1Icon width="16" height="16" aria-hidden="true" /></button>
      </header>

      <div className="note-panel-body" ref={panelBodyRef} tabIndex={0} role="region" aria-label="Note et réponses">
        <div className="note-editor">
          <label className="note-field-label" htmlFor="video-note">Note personnelle</label>
          <textarea id="video-note" value={note} onChange={(event) => onNoteChange(event.target.value)} placeholder="Copie un passage, ajoute une idée ou prépare une question…" />
          {saveState === "local" && note.trim() ? <p className="note-save-status" role="status">Note enregistrée sur cet appareil.</p> : null}
        </div>

        {selectedExcerpt ? (
          <blockquote className="selected-excerpt"><button type="button" onClick={onClearSelection} aria-label="Effacer la sélection"><Cross1Icon aria-hidden="true" /></button>{selectedExcerpt}</blockquote>
        ) : null}

        <div className="ai-conversation" role="log" aria-label="Conversation avec Gemini" aria-live="polite">
          {!selectedExcerpt && conversation.length === 0 && aiState.status !== "loading" ? (
            <div className="conversation-empty">
              <SiGooglegemini className="gemini-brand-icon" aria-hidden="true" />
              <p>Pose une question sur le résumé ou sélectionne un passage à approfondir.</p>
            </div>
          ) : null}
          {conversation.map((entry, index) => (
            <div className="chat-turn" key={`${entry.createdAt || index}-${index}`}>
              <div className="chat-message user-message"><span>Vous</span><p>{entry.question}</p></div>
              <article className="chat-message assistant-message">
                <header><span><SiGooglegemini className="gemini-brand-icon" aria-hidden="true" /> Gemini</span><small>{entry.model || "Gemini"}</small></header>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{entry.answer}</ReactMarkdown>
                <footer>
                  <button type="button" onClick={() => onAddAiToNote(entry)}><PlusIcon aria-hidden="true" /> Ajouter à la Note</button>
                  <button type="button" onClick={() => onCopyAi(entry.answer)}><CopyIcon aria-hidden="true" /> Copier</button>
                </footer>
              </article>
            </div>
          ))}
          {aiState.status === "loading" ? (
            <div className="chat-turn pending-turn">
              <div className="chat-message user-message"><span>Vous</span><p>{aiState.pendingQuestion}</p></div>
              <div className="chat-message assistant-message ai-typing" aria-label="Gemini rédige une réponse"><i /><i /><i /><span>Gemini analyse le contexte…</span></div>
            </div>
          ) : null}
        </div>
      </div>

      <form className="ai-composer" onSubmit={onAskGemini}>
        {aiState.status === "error" ? <p className="ai-error" role="alert"><ExclamationTriangleIcon aria-hidden="true" /> {aiState.error} Tu peux réessayer sans perdre la conversation.</p> : null}
        <label className="note-field-label" htmlFor="deep-dive-question">Question</label>
        <textarea
          id="deep-dive-question"
          value={question}
          onChange={(event) => onQuestionChange(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") event.currentTarget.form?.requestSubmit();
          }}
          placeholder={conversation.length ? "Pose une question complémentaire…" : "Ex. Quelles affirmations faut-il vérifier ?"}
        />
        <div className="ai-actions">
          {geminiAvailable ? <button className="gemini-action" type="submit" disabled={aiState.status === "loading"}><SiGooglegemini className="gemini-brand-icon" aria-hidden="true" /> {aiState.status === "loading" ? "Analyse…" : geminiConfigured ? aiState.status === "error" ? "Réessayer" : "Envoyer à Gemini" : "Configurer Gemini"}</button> : null}
          <button className="chatgpt-action" type="button" onClick={onOpenChatGpt}><OpenInNewWindowIcon aria-hidden="true" /> Copier et ouvrir ChatGPT</button>
        </div>
      </form>
    </aside>
  );
}

function ApiKeySettingsDialog({ reason, configured, onConfigured, videoAnalysisMode, onVideoAnalysisModeChange, onClose }) {
  const [saveState, setSaveState] = useState({ status: "idle", message: "" });
  const [securityInfo, setSecurityInfo] = useState({ storage: "unknown", legacyEnvironment: false });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/api-keys", { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => {
        if (cancelled || !payload) return;
        onConfigured(payload.configured);
        setSecurityInfo({
          storage: payload.storage || "unknown",
          legacyEnvironment: Boolean(payload.legacyEnvironment),
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [onConfigured]);

  const intro = reason === "first-use"
    ? "Transcript utilise Gemini dans cette version. Colle une clé Google AI Studio : elle sera chiffrée et synchronisée automatiquement."
    : reason === "quota"
      ? "Le quota Gemini courant est atteint. Colle une clé issue d'un autre projet Google : le job en pause reprendra automatiquement."
      : "Gemini est actif aujourd'hui. Le moteur Transcript est aussi compatible avec OpenAI (GPT) et Anthropic (Claude) ; ces choix apparaîtront ici lorsque leurs connecteurs Web seront activés.";

  const syncKey = useCallback(async (name, value) => {
    setSaveState({ status: "saving", message: "Synchronisation sécurisée…" });
    try {
      const response = await fetch("/api/settings/api-keys", {
        method: value === null ? "DELETE" : "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(value === null ? { name } : { keys: { [name]: value } }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Synchronisation impossible.");
      onConfigured({
        geminiSummary: Boolean(payload.configured?.geminiSummary),
        geminiSummaryBackup: Boolean(payload.configured?.geminiSummaryBackup),
        geminiDeepDive: Boolean(payload.configured?.geminiDeepDive),
      });
      setSecurityInfo({
        storage: payload.storage || securityInfo.storage,
        legacyEnvironment: Boolean(payload.legacyEnvironment),
      });
      setSaveState({ status: "success", message: value === null ? "Clé retirée du coffre." : "Clé synchronisée dans le coffre." });
      return payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Synchronisation impossible.";
      setSaveState({ status: "error", message });
      throw new Error(message);
    }
  }, [onConfigured, securityInfo.storage]);

  const migrateLegacyKeys = async () => {
    setSaveState({ status: "saving", message: "Migration vers le coffre sécurisé…" });
    try {
      const response = await fetch("/api/settings/api-keys/migrate", {
        method: "POST",
        headers: { accept: "application/json" },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Migration impossible.");
      onConfigured(payload.configured);
      setSecurityInfo({
        storage: payload.storage || "unknown",
        legacyEnvironment: Boolean(payload.legacyEnvironment),
      });
      setSaveState({ status: "success", message: payload.migrated ? "Clés déplacées dans le Trousseau macOS." : "Aucune ancienne clé à migrer." });
    } catch (error) {
      setSaveState({ status: "error", message: error instanceof Error ? error.message : "Migration impossible." });
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation" onClick={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog api-key-dialog" role="dialog" aria-modal="true" aria-labelledby="api-key-title">
        <header>
          <div><p className="eyebrow">Paramètres</p><h2 id="api-key-title">Clés API</h2><p className="dialog-intro">{intro}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Fermer"><CrossCircledIcon width="23" height="23" /></button>
        </header>

        <div className="free-key-callout">
          <span className="provider-mark"><SiGooglegemini className="gemini-provider-logo" aria-hidden="true" /></span>
          <div><strong>Gemini est le fournisseur actif</strong><p>Google fournit des clés gratuites via AI Studio, avec un quota propre à chaque projet.</p></div>
          <a href="https://ai.google.dev/gemini-api/docs/api-key" target="_blank" rel="noreferrer">Créer une clé <ExternalLinkIcon aria-hidden="true" /></a>
        </div>

        <div className="api-key-form">
          <div className="video-analysis-setting">
            <label htmlFor="video-analysis-mode">Analyse visuelle</label>
            <select id="video-analysis-mode" value={videoAnalysisMode} onChange={(event) => onVideoAnalysisModeChange(event.target.value)}>
              <option value="auto">Automatique</option>
              <option value="always">Toujours activée</option>
              <option value="off">Désactivée</option>
            </select>
            <p>Utilise la clé Résumés d’un projet Gemini gratuit confirmé dans la configuration locale.</p>
          </div>
          {securityInfo.legacyEnvironment ? (
            <div className="legacy-key-warning" role="status">
              <ExclamationTriangleIcon aria-hidden="true" />
              <div><strong>Ancienne clé détectée en clair</strong><p>Déplace-la dans le Trousseau macOS, puis retire-la automatiquement du fichier `.env`.</p></div>
              <button type="button" onClick={() => void migrateLegacyKeys()} disabled={saveState.status === "saving"}>Sécuriser maintenant</button>
            </div>
          ) : null}
          <ApiKeyField
            name="geminiSummary"
            id="gemini-summary-key"
            label="Résumés vidéo"
            description="Utilisée pour produire les résumés des vidéos et playlists."
            configured={configured.geminiSummary}
            onSync={syncKey}
          />
          <ApiKeyField
            name="geminiDeepDive"
            id="gemini-deep-dive-key"
            label="Approfondissements"
            description="Utilisée pour les questions posées depuis un passage sélectionné."
            configured={configured.geminiDeepDive}
            onSync={syncKey}
          />
          <ApiKeyField
            name="geminiSummaryBackup"
            id="gemini-summary-backup-key"
            label="Clé de secours · résumés"
            description="Essayée automatiquement si la clé principale atteint son quota. Le job reprend aussi après son renouvellement."
            configured={configured.geminiSummaryBackup}
            onSync={syncKey}
          />

          <div className="two-key-advice">
            <InfoCircledIcon aria-hidden="true" />
            <p><strong>Astuce quota :</strong> crée deux projets Google AI Studio distincts si tu veux séparer Résumés et Approfondissements. Deux clés du même projet partagent généralement le même quota.</p>
          </div>
          <div className="key-security-note"><LockClosedIcon aria-hidden="true" /><span>{securityInfo.storage === "macos-keychain" ? "Sur ce Mac, les clés sont chiffrées dans le Trousseau macOS." : "Les clés sont confiées au coffre de secrets du serveur."} Leur valeur n'est jamais renvoyée au navigateur, affichée dans les paramètres ou écrite dans les logs.</span></div>

          {saveState.status === "error" ? <p className="key-save-feedback error" role="alert">{saveState.message}</p> : null}
        </div>
      </section>
    </div>
  );
}

const MASKED_API_KEY = "••••••••••••";

function isValidApiKeyDraft(value) {
  return value.length >= 20 && value.length <= 512 && !/\s/.test(value);
}

function ApiKeyField({ name, id, label, description, configured, onSync }) {
  const [draft, setDraft] = useState(configured ? MASKED_API_KEY : "");
  const [dirty, setDirty] = useState(false);
  const [syncState, setSyncState] = useState(configured ? "saved" : "empty");
  const inFlightValue = useRef(null);

  useEffect(() => {
    if (dirty || inFlightValue.current !== null) return;
    setDraft(configured ? MASKED_API_KEY : "");
    setSyncState(configured ? "saved" : "empty");
  }, [configured, dirty]);

  const commitDraft = useCallback(async (candidate) => {
    const normalized = candidate.trim();
    if (normalized === MASKED_API_KEY || inFlightValue.current === normalized) return;
    if (normalized && !isValidApiKeyDraft(normalized)) {
      setSyncState("incomplete");
      return;
    }
    inFlightValue.current = normalized;
    setSyncState("saving");
    try {
      await onSync(name, normalized || null);
      setDraft(normalized ? MASKED_API_KEY : "");
      setDirty(false);
      setSyncState(normalized ? "saved" : "empty");
    } catch {
      setSyncState("error");
    } finally {
      if (inFlightValue.current === normalized) inFlightValue.current = null;
    }
  }, [name, onSync]);

  useEffect(() => {
    if (!dirty) return undefined;
    const normalized = draft.trim();
    if (normalized && normalized !== MASKED_API_KEY && !isValidApiKeyDraft(normalized)) {
      setSyncState("incomplete");
      return undefined;
    }
    setSyncState("pending");
    const timer = window.setTimeout(() => void commitDraft(draft), 700);
    return () => window.clearTimeout(timer);
  }, [commitDraft, dirty, draft]);

  const statusLabel = {
    empty: "Ajoute une clé",
    incomplete: "Saisie en cours",
    pending: "Synchronisation…",
    saving: "Synchronisation…",
    saved: "Synchronisée",
    error: "À vérifier",
  }[syncState];

  return (
    <section className="api-key-field">
      <div className="api-key-field-heading">
        <label htmlFor={id}>{label}</label>
        <p>{description}</p>
      </div>
      <div className="secret-input-wrap" data-sync-state={syncState}>
        <LockClosedIcon aria-hidden="true" />
        <input
          id={id}
          type="password"
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setDirty(true); }}
          onFocus={(event) => { if (!dirty && configured) event.currentTarget.select(); }}
          onBlur={() => { if (dirty) void commitDraft(draft); }}
          placeholder="Coller la clé API"
          aria-describedby={`${id}-sync`}
          autoComplete="off"
          spellCheck="false"
        />
        <span className="api-key-sync-state" id={`${id}-sync`} data-state={syncState}>
          {syncState === "saved" ? <CheckIcon aria-hidden="true" /> : syncState === "saving" || syncState === "pending" ? <ReloadIcon aria-hidden="true" /> : null}
          {statusLabel}
        </span>
      </div>
      <small className="api-key-field-help">Colle une nouvelle clé pour la remplacer ; efface le champ pour la retirer. Aucun bouton Enregistrer n'est nécessaire.</small>
    </section>
  );
}

function QuotaDialog({ onOpenSettings, onClose }) {
  return (
    <div className="dialog-backdrop quota-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog quota-dialog" role="alertdialog" aria-modal="true" aria-labelledby="quota-title">
        <span className="quota-icon"><ExclamationTriangleIcon width="26" height="26" aria-hidden="true" /></span>
        <p className="eyebrow">Usage maximal atteint</p>
        <h2 id="quota-title">Quota Gemini atteint</h2>
        <p>Le traitement des nouvelles vidéos est mis en pause, mais les cartes, notes et réponses IA déjà enregistrées restent lisibles. Le job réessaiera automatiquement, ou reprendra dès qu'une clé de secours est enregistrée.</p>
        <div className="dialog-actions"><button type="button" onClick={onClose}>Continuer à lire</button><button className="primary-dialog-action" type="button" onClick={onOpenSettings}>Ajouter une clé de secours</button></div>
      </section>
    </div>
  );
}
