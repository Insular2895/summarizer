import { BookmarkIcon, CardStackIcon, CheckIcon, Cross1Icon, DownloadIcon, ExclamationTriangleIcon, FileTextIcon, ReaderIcon, ReloadIcon, TrashIcon } from "@radix-ui/react-icons";
import { useState } from "react";
import { IconTile } from "../../components/IconTile.tsx";

export function HistoryDetailDialog({ entry, maxiBrainAction, onClose, onReview, onDelete, onExport, exportState }) {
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
