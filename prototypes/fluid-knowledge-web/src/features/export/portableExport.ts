import type { ExportOptions, ExportStatus } from "./export.types.ts";
import { readExportFrames } from "./evidenceFrames.ts";
import { FRAME_LINE, buildReadme, deepDiveMarkdown, slugifyFilename } from "./exportEntries.ts";
import { downloadPdfExport } from "./pdfExport.ts";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function downloadZipExport({ playlistTitle, entries, receiptId, exportedAt }: ExportOptions) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  zip.file("README.md", buildReadme(playlistTitle, entries, exportedAt));
  zip.file("manifest.json", JSON.stringify({ receiptId, exportedAt, playlist: playlistTitle, keptCount: entries.length }, null, 2));
  const folder = zip.folder("videos") ?? zip;
  for (const [index, video] of entries.entries()) {
    const frames = await readExportFrames(video);
    const visual = video.visual ? `video_analysis: ${JSON.stringify(video.visual)}\n` : "";
    const frontmatter = `---\ntitle: ${JSON.stringify(video.title)}\nurl: ${JSON.stringify(video.url)}\nvideo_id: ${video.videoId || video.id}\n${visual}---\n\n`;
    const noteSection = video.note.trim() ? `\n\n## Note personnelle\n\n${video.note.trim()}\n` : "\n";
    const markdown = video.fullSummary.replace(FRAME_LINE, (line: string, caption: string, filename: string) => frames.some((frame) => frame.filename === filename) ? line : caption);
    for (const frame of frames) folder.file(`frames/${frame.filename}`, frame.bytes);
    folder.file(`${String(index + 1).padStart(3, "0")}-${slugifyFilename(video.title)}.md`, frontmatter + markdown + noteSection + deepDiveMarkdown(video.deepDives));
  }
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
  const exportSlug = slugifyFilename(playlistTitle.split("—")[0].trim());
  downloadBlob(blob, `${exportSlug}-${entries.length}-videos.zip`);
}

export async function downloadPortableExport(format: string, options: ExportOptions) {
  if (format === "zip") return downloadZipExport(options);
  if (format === "pdf") return downloadPdfExport(options);
  throw new Error("Format d'export non pris en charge.");
}

export function exportIsBusy(status: ExportStatus) {
  return status === "preparing" || status === "processing";
}

export function yieldToBrowser() {
  return new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}
