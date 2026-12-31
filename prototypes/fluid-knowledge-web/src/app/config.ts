import examplePlaylist from "../generated/playlist32.example.json";
import playlist32 from "../generated/playlist32.json";

export const REMOTE_ANALYSIS = import.meta.env.VITE_TRANSCRIPT_REMOTE_ANALYSIS === "1";

export const REMOTE_PREVIEW = REMOTE_ANALYSIS || import.meta.env.VITE_TRANSCRIPT_REMOTE_PREVIEW === "1";

export const ANALYSIS_DISABLED = REMOTE_PREVIEW && !REMOTE_ANALYSIS;

export const EXPORT_WORKFLOW_PREVIEW = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("exportWorkflow") === "preview";

export const initialVideos = REMOTE_PREVIEW ? examplePlaylist : playlist32;

export const INITIAL_PLAYLIST = {
  id: REMOTE_PREVIEW ? "vercel-preview" : "playlist-32",
  name: REMOTE_PREVIEW ? "Vidéos de démonstration" : "Playlist 32",
  title: REMOTE_PREVIEW ? "Vidéos de démonstration" : "Playlist 32 — Synthèses YouTube",
  sourceLabel: `${initialVideos.length} résumé${initialVideos.length > 1 ? "s" : ""} structuré${initialVideos.length > 1 ? "s" : ""}`,
  videos: initialVideos,
  total: initialVideos.length,
  jobStatus: "completed",
};

export const HISTORY_STORAGE_KEY = "fluid-knowledge-history";

export const HISTORY_LIMIT = 30;

export const ACTIVE_JOB_STORAGE_KEY = "fluid-knowledge-active-youtube-job";

export const VISUAL_MODE_STORAGE_KEY = "summariz-video-analysis-mode";

export const EMPTY_DEEP_DIVES = [];
