import type { ReactNode } from "react";
import type { HistoryEntry } from "../session/session.types.ts";
import type { ReceiptExportState } from "../export/export.types.ts";
import { BookmarkIcon, CardStackIcon, CheckIcon, Cross1Icon, DownloadIcon, ExclamationTriangleIcon, FileTextIcon, ReaderIcon, ReloadIcon, TrashIcon } from "@radix-ui/react-icons";
import { useState } from "react";
import { IconTile } from "../../components/IconTile.tsx";
import text from "./content/fr.json";

interface HistoryDetailDialogProps {
  entry: HistoryEntry;
  maxiBrainAction: ReactNode;
  onClose: () => void;
  onReview: () => void;
  onDelete: (id: string) => void;
  onExport: (format: string) => void;
  exportState: ReceiptExportState;
}

export function HistoryDetailDialog({ entry, maxiBrainAction, onClose, onReview, onDelete, onExport, exportState }: HistoryDetailDialogProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const kept = (entry.decisions || []).filter((item) => item.decision === "keep");
  const discarded = (entry.decisions || []).filter((item) => item.decision === "discard");
  const exporting = exportState.status === "exporting";

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog history-dialog" role="dialog" aria-modal="true" aria-labelledby="history-detail-title">
        <header><div><p className="eyebrow">{entry.active ? "Session active" : "Reçu d'export"}</p><h2 id="history-detail-title">{entry.sourceTitle}</h2></div><button className="icon-button history-close-button" type="button" onClick={onClose} aria-label={text.fermer}><Cross1Icon width="16" height="16" /></button></header>

        <div className="history-detail-stats">
          <div><IconTile icon={CardStackIcon} /><span>{text.total}</span><strong>{entry.videoCount}</strong></div>
          <div><IconTile icon={BookmarkIcon} tone="green" /><span>{text.gardees}</span><strong>{entry.keptCount}</strong></div>
          <div><IconTile icon={Cross1Icon} tone="red" /><span>{text.ecartees}</span><strong>{entry.discardedCount}</strong></div>
          <div><IconTile icon={ExclamationTriangleIcon} tone="amber" /><span>{text.echec}</span><strong>{entry.failedCount}</strong></div>
        </div>

        <dl className="history-receipt">
          <div><dt>{text.statut}</dt><dd>{entry.finalStatus}</dd></div>
          <div><dt>{text.export}</dt><dd>{entry.exportStatus}</dd></div>
          <div><dt>{text.destination}</dt><dd>{entry.destination || "Pas encore choisie"}</dd></div>
          {entry.finishedAt ? <div><dt>{text.termineLe}</dt><dd>{new Date(entry.finishedAt).toLocaleString("fr-FR")}</dd></div> : null}
          {entry.lastDownloadedAt ? <div><dt>{text.derniereCopie}</dt><dd>{entry.lastDownloadedFormat === "pdf" ? "PDF" : "ZIP"} · {new Date(entry.lastDownloadedAt).toLocaleString("fr-FR")}</dd></div> : null}
        </dl>

        <div className="decision-audit">
          <section><h3>Gardées · {kept.length}</h3>{kept.length ? <ul>{kept.slice(0, 6).map((item) => <li key={item.id}>{item.title}</li>)}</ul> : <p>{text.aucuneVideoGardee}</p>}</section>
          <section><h3>Écartées · {discarded.length}</h3>{discarded.length ? <ul>{discarded.slice(0, 6).map((item) => <li key={item.id}>{item.title}</li>)}</ul> : <p>{text.aucuneVideoEcartee}</p>}</section>
        </div>

        {!entry.active && kept.length ? (
          <section className="receipt-export-panel" aria-labelledby="receipt-export-title">
            <header>
              <IconTile icon={DownloadIcon} tone="blue" size={19} />
              <div><h3 id="receipt-export-title">{text.telechargerUneNouvelleCopie}</h3><p>{text.choisisPdfOuZipSans}</p></div>
            </header>
            <div className="receipt-export-actions">
              <button type="button" onClick={() => onExport("pdf")} disabled={exporting} data-format="pdf">
                <IconTile icon={ReaderIcon} tone="blue" />
                <span><strong>{text.pdfPropre}</strong><small>{text.lectureEtPartage}</small></span>
                <DownloadIcon aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onExport("zip")} disabled={exporting} data-format="zip">
                <IconTile icon={FileTextIcon} />
                <span><strong>{text.zipMarkdown}</strong><small>{text.archivePortable}</small></span>
                <DownloadIcon aria-hidden="true" />
              </button>
            </div>
            {exportState.status !== "idle" ? <p className={`receipt-export-feedback ${exportState.status}`} role="status">{exportState.status === "error" ? <ExclamationTriangleIcon aria-hidden="true" /> : exportState.status === "exporting" ? <ReloadIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}{exportState.message}</p> : null}
          </section>
        ) : null}

        {maxiBrainAction ? <div className="history-export">{maxiBrainAction}</div> : null}

        {entry.active ? (
          <button className="history-primary-action" type="button" onClick={onReview}>{text.reprendreReview}</button>
        ) : confirmDelete ? (
          <div className="delete-confirmation" role="alert">
            <div><strong>{text.retirerCeRecuDeCet}</strong><span>{text.maxiBrainLesPdfZip}</span></div>
            <div><button type="button" onClick={() => setConfirmDelete(false)}>{text.annuler}</button><button className="danger-button" type="button" onClick={() => onDelete(entry.id)}>{text.retirer}</button></div>
          </div>
        ) : (
          <button className="remove-history-action" type="button" onClick={() => setConfirmDelete(true)}><TrashIcon aria-hidden="true" /> {text.retirerDeHistorique}</button>
        )}
      </section>
    </div>
  );
}
