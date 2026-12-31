import { ArchiveIcon, ArrowLeftIcon, CheckCircledIcon, ChevronRightIcon, DownloadIcon, ExclamationTriangleIcon, ReaderIcon, ReloadIcon } from "@radix-ui/react-icons";
import { exportIsBusy } from "../export/portableExport.ts";

export function CompletionWorkspace({ keptCount, discardedCount, totalVideos, maxiBrainAction, exportState, onExport, onUndo }) {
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
