import type { ExportOptions } from "./export.types.ts";
import { readExportFrames } from "./evidenceFrames.ts";
import { markdownToPlainText, slugifyFilename } from "./exportEntries.ts";

export async function downloadPdfExport({ playlistTitle, entries, exportedAt }: ExportOptions) {
  const { jsPDF } = await import("jspdf");
  const document = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = 210;
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const footerY = 285;
  let y = 22;

  const addPage = () => {
    document.addPage();
    y = 22;
  };
  const ensureSpace = (height: number) => {
    if (y + height > footerY - 8) addPage();
  };
  const writeLines = (text: string, {
    size = 9.5,
    lineHeight = 4.8,
    bold = false,
    color = [47, 54, 65],
    after = 3,
  }: { size?: number; lineHeight?: number; bold?: boolean; color?: [number, number, number]; after?: number } = {}) => {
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
