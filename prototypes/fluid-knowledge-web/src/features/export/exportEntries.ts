import type { Video } from "../../components/video/video.types.ts";
import type { DecisionSlot, DeepDive, DeepDives, HistoryEntry, Notes } from "../session/session.types.ts";
import type { ExportEntry } from "./export.types.ts";
export const FRAME_LINE = /^!\[([^\]\n]*)\]\(frames\/([a-f0-9]{32}\.jpg)\)$/gm;

export function reviewForMaxiBrain(audit: HistoryEntry["decisions"], notes: Notes, deepDives: DeepDives) {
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

export function slugifyFilename(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 72) || "video";
}

export function buildExportEntries(videos: Video[], decisions: DecisionSlot[], notes: Notes, deepDives: DeepDives): ExportEntry[] {
  return videos
    .map((video, index) => ({
      ...video,
      decision: decisions[index],
      note: notes[video.id] || "",
      deepDives: deepDives[video.id] || [],
    }))
    .filter((video) => video.decision === "keep");
}

export function buildReadme(playlistTitle: string, entries: ExportEntry[], exportedAt: string) {
  const list = entries.map((video, index) => `${index + 1}. ${video.local ? video.title : `[${video.title}](${video.url})`}`).join("\n");
  return `# ${playlistTitle}\n\nExporté le ${new Date(exportedAt).toLocaleString("fr-FR")}\n\n${entries.length} vidéo${entries.length > 1 ? "s" : ""} gardée${entries.length > 1 ? "s" : ""}.\n\n## Contenu\n\n${list}\n`;
}

export function deepDiveMarkdown(entries: DeepDive[]) {
  if (!entries?.length) return "";
  return `\n\n## Approfondissements IA sauvegardés\n\n${entries
    .map((entry) => `### ${entry.question || "Approfondissement"}\n\n${entry.answer}`)
    .join("\n\n")}\n`;
}

export function markdownToPlainText(markdown: string) {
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
