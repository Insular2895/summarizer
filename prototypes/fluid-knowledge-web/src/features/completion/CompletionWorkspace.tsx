import type { ReactNode } from "react";
import type { ExportState } from "../export/export.types.ts";
import { ArchiveIcon, ArrowLeftIcon, CheckCircledIcon, ChevronRightIcon, DownloadIcon, ExclamationTriangleIcon, ReaderIcon, ReloadIcon } from "../../components/icons.tsx";
import { exportIsBusy } from "../export/portableExport.ts";
import text from "./content/fr.json";

interface CompletionWorkspaceProps {
  keptCount: number;
  discardedCount: number;
  totalVideos: number;
  maxiBrainAction: ReactNode;
  exportState: ExportState;
  onExport: (format: string) => void;
  onUndo: () => void;
}

export function CompletionWorkspace({ keptCount, discardedCount, totalVideos, maxiBrainAction, exportState, onExport, onUndo }: CompletionWorkspaceProps) {
  const exporting = exportIsBusy(exportState.status);
  const noSelection = keptCount === 0;

  return (
    <div className="completion-page" data-testid="completion-page">
      <header className="page-heading completion-heading">
        <div><p className="eyebrow">{text.reviewTerminee}</p><h1>{text.choisirLaSortie}</h1><p>{text.lesDecisionsSontEnregistreesRien}</p></div>
        <span className="completion-mark"><CheckCircledIcon width="30" height="30" aria-hidden="true" /></span>
      </header>

      <section className="completion-card" aria-labelledby="completion-title">
        <div className="completion-summary">
          <div><span>{text.videosTraitees}</span><strong>{totalVideos}</strong></div>
          <div><span>{text.gardees}</span><strong className="positive-number">{keptCount}</strong></div>
          <div><span>{text.ecartees}</span><strong>{discardedCount}</strong></div>
        </div>

        <div className="completion-copy">
          <p className="eyebrow">{text.destination}</p>
          <h2 id="completion-title">{text.queVeuxTuRecevoir}</h2>
          <p>{text.leZipMarkdownEstLe}</p>
        </div>

        {noSelection ? (
          <div className="empty-selection">
            <ArchiveIcon width="24" height="24" aria-hidden="true" />
            <div><strong>{text.aucuneVideoGardee}</strong><span>{text.tuPeuxTerminerSansCreer}</span></div>
            <button type="button" onClick={() => void onExport("none")} disabled={exporting}>{text.terminerSansExport}</button>
          </div>
        ) : (
          <div className="export-options">
            <button className="export-option primary-export" type="button" onClick={() => void onExport("zip")} disabled={exporting}>
              <span className="export-icon"><DownloadIcon width="22" height="22" aria-hidden="true" /></span>
              <span><strong>{text.zipMarkdown}</strong><small>{text.readmeManifesteEtUnFichier}</small></span>
              <span className="recommended-chip">{text.recommande}</span>
              <ChevronRightIcon aria-hidden="true" />
            </button>
            <button className="export-option" type="button" onClick={() => void onExport("pdf")} disabled={exporting}>
              <span className="export-icon"><ReaderIcon width="22" height="22" aria-hidden="true" /></span>
              <span><strong>{text.pdfPropre}</strong><small>{text.unDocumentLisiblePretPartager}</small></span>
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
          <ArrowLeftIcon aria-hidden="true" /> {text.revenirLaDerniereVideo}
        </button>
      </section>
    </div>
  );
}
