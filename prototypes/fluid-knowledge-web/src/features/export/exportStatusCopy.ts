import type { ExportStatus } from "./export.types.ts";

export const STATUS_COPY: Partial<Record<ExportStatus, { title: string; eyebrow: string }>> & { idle: { title: string; eyebrow: string } } = {
  idle: { title: "Ready to export", eyebrow: "Export workflow" },
  preparing: { title: "Preparing export", eyebrow: "Collecting knowledge" },
  processing: { title: "Building document", eyebrow: "Assembling content" },
  success: { title: "Export ready", eyebrow: "Document generated" },
  error: { title: "Export interrupted", eyebrow: "Action required" },
  cancelled: { title: "Export cancelled", eyebrow: "Nothing was deleted" },
};
