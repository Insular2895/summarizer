import type { HistoryEntry } from "../session/session.types.ts";
import { useEffect, useState } from "react";
import { HISTORY_LIMIT } from "../../app/config.ts";
import { HistoryList } from "./HistoryList.tsx";
import { groupHistory } from "./historyGroups.ts";
import text from "./content/fr.json";

interface HistoryWorkspaceProps {
  activeEntry: HistoryEntry | null;
  entries: HistoryEntry[];
  onOpen: (id: string) => void;
  onReview: () => void;
  onClearHistory: () => void;
  onRemoveEntries: (ids: string[]) => void;
}

function ActiveSession({ entry, onOpen, onReview }: { entry: HistoryEntry; onOpen: (id: string) => void; onReview: () => void }) {
  const remaining = entry.videoCount - entry.decisions.filter((item) => item.decision).length;
  const progress = remaining ? `${remaining} fiche${remaining > 1 ? "s" : ""} à trier` : "Tout est trié";
  return (
    <section className="history-active" aria-label={text.enCours}>
      <button className="history-active-main" type="button" onClick={() => onOpen(entry.id)} aria-label={`Consulter ${entry.sourceTitle}`}>
        <strong>{entry.sourceTitle}</strong>
        <span>{entry.finalStatus === "Review" ? progress : `${entry.finalStatus} · ${progress}`}</span>
      </button>
      <button className="solid-button" type="button" onClick={onReview} aria-label={text.reprendreReview}>{text.reprendre}</button>
    </section>
  );
}

export function HistoryWorkspace({ activeEntry, entries, onOpen, onReview, onClearHistory, onRemoveEntries }: HistoryWorkspaceProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const availableIds = new Set(entries.map((entry) => entry.id));
    setSelectedIds((current) => current.filter((id) => availableIds.has(id)));
    if (!entries.length) setEditing(false);
  }, [entries]);

  const clearHistory = () => {
    onClearHistory();
    setConfirmClear(false);
    setEditing(false);
    setSelectedIds([]);
  };

  const toggleEditing = () => {
    setEditing((current) => !current);
    setConfirmClear(false);
    setSelectedIds([]);
  };

  const toggleEntry = (entryId: string) => {
    setSelectedIds((current) => current.includes(entryId)
      ? current.filter((id) => id !== entryId)
      : [...current, entryId]);
  };

  const toggleAll = () => {
    setSelectedIds((current) => current.length === entries.length ? [] : entries.map((entry) => entry.id));
  };

  const removeSelected = () => {
    onRemoveEntries(selectedIds);
    setSelectedIds([]);
    setEditing(false);
  };

  return (
    <div className="simple-page history-page" data-testid="history-page">
      <header className="history-heading">
        <h1>{text.history}</h1>
        {entries.length ? <button className="quiet-button" type="button" onClick={toggleEditing} aria-pressed={editing}>{editing ? text.terminer : text.modifier}</button> : null}
      </header>

      {activeEntry ? <ActiveSession entry={activeEntry} onOpen={onOpen} onReview={onReview} /> : null}

      {editing ? (
        <div className="history-selection-bar" role="toolbar" aria-label={text.modifierHistory}>
          <button className="quiet-button" type="button" onClick={toggleAll}>{selectedIds.length === entries.length ? "Tout désélectionner" : "Tout sélectionner"}</button>
          {selectedIds.length ? <span>{selectedIds.length} sélectionné{selectedIds.length > 1 ? "s" : ""}</span> : null}
          <button className="quiet-button danger" type="button" onClick={removeSelected} disabled={!selectedIds.length}>Retirer{selectedIds.length ? ` (${selectedIds.length})` : ""}</button>
          <button className="quiet-button danger" type="button" onClick={() => setConfirmClear(true)}>{text.toutVider}</button>
        </div>
      ) : null}
      {confirmClear ? (
        <div className="history-clear-confirmation" role="alert">
          <div>
            <strong>{text.viderHistorySurCetAppareil}</strong>
            <span>{text.lesContenusMaxiBrainPdf}</span>
          </div>
          <button className="quiet-button" type="button" onClick={() => setConfirmClear(false)}>{text.annuler}</button>
          <button className="danger-button" type="button" onClick={clearHistory}>{text.viderHistory}</button>
        </div>
      ) : null}

      {groupHistory(entries).map((group) => (
        <section className="history-group" key={`${group.label}-${group.entries[0].id}`} aria-label={group.label}>
          <h2>{group.label}</h2>
          <HistoryList
            entries={group.entries}
            onOpen={onOpen}
            selecting={editing}
            selectedIds={selectedIds}
            onToggle={toggleEntry}
            onRemove={(entryId) => onRemoveEntries([entryId])}
          />
        </section>
      ))}
      {entries.length
        ? <p className="history-count" aria-label={`${entries.length} reçus sur ${HISTORY_LIMIT} maximum`}>{text.les30RecusLesPlus}</p>
        : <div className="history-group"><h2>{text.aucunExportTermine}</h2><p>{text.laPremiereEntreeApparaitraApres}</p></div>}
    </div>
  );
}
