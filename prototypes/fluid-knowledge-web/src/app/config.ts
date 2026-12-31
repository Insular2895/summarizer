import type { Video } from "../components/video/video.types.ts";
import type { DeepDive, Playlist } from "../features/session/session.types.ts";
import examplePlaylist from "../generated/playlist32.example.json";

export const REMOTE_ANALYSIS = import.meta.env.VITE_TRANSCRIPT_REMOTE_ANALYSIS === "1";

export const REMOTE_PREVIEW = REMOTE_ANALYSIS || import.meta.env.VITE_TRANSCRIPT_REMOTE_PREVIEW === "1";

export const ANALYSIS_DISABLED = REMOTE_PREVIEW && !REMOTE_ANALYSIS;

export const EXPORT_WORKFLOW_PREVIEW = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("exportWorkflow") === "preview";

// Produit sur chaque poste par sync:playlist32, jamais publié ; sans lui, le jeu fictif prend sa place.
const generated = Object.values(import.meta.glob<Video[]>("../generated/playlist32.json", { eager: true, import: "default" }))[0];

export const initialVideos: Video[] = REMOTE_PREVIEW ? examplePlaylist : generated ?? examplePlaylist;

export const INITIAL_PLAYLIST: Playlist = {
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

export const EMPTY_DEEP_DIVES: DeepDive[] = [];
