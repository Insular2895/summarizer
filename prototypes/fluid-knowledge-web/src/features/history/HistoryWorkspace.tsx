import { ArchiveIcon, CheckIcon, Cross1Icon, InfoCircledIcon, Pencil2Icon, TrashIcon } from "@radix-ui/react-icons";
import { useEffect, useState } from "react";
import { HISTORY_LIMIT } from "../../app/config.ts";
import { HistoryTable } from "./HistoryTable.tsx";

export function HistoryWorkspace({ activeEntry, entries, onOpen, onReview, onClearHistory, onRemoveEntries }) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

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

  const toggleEntry = (entryId) => {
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
      <header className="page-heading"><div><p className="eyebrow">Bibliothèque locale</p><h1>History</h1><p>Retrouve tes exports récents et ouvre leur reçu.</p></div></header>

      {activeEntry ? (
        <section className="history-section" aria-labelledby="active-history-title">
          <div className="history-section-heading"><div><p className="eyebrow">En cours</p><h2 id="active-history-title">Session active</h2></div><button type="button" onClick={onReview}>Reprendre Review</button></div>
          <HistoryTable entries={[activeEntry]} onOpen={onOpen} />
        </section>
      ) : null}

      <section className="history-section history-library" aria-labelledby="finished-history-title">
        <div className="history-section-heading">
          <div>
            <p className="eyebrow">Exports confirmés</p>
            <h2 id="finished-history-title">Terminés</h2>
            <p className="history-retention-note">Les 30 reçus les plus récents sur cet appareil.</p>
          </div>
          <div className="history-heading-actions">
            <span className="history-count" aria-label={`${entries.length} reçus sur ${HISTORY_LIMIT} maximum`}>{entries.length} sur {HISTORY_LIMIT}</span>
            {entries.length ? (
              <button className="history-edit-button" type="button" onClick={toggleEditing} aria-pressed={editing}>
                {editing ? <Cross1Icon aria-hidden="true" /> : <Pencil2Icon aria-hidden="true" />}
                {editing ? "Terminer" : "Modifier"}
              </button>
            ) : null}
          </div>
        </div>
        {editing ? (
          <div className="history-selection-bar" role="toolbar" aria-label="Modifier History">
            <button type="button" onClick={toggleAll}>
              <CheckIcon aria-hidden="true" />
              {selectedIds.length === entries.length ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
            <span>{selectedIds.length ? `${selectedIds.length} sélectionné${selectedIds.length > 1 ? "s" : ""}` : "Sélectionne un ou plusieurs reçus"}</span>
            <div>
              <button className="history-remove-selected" type="button" onClick={removeSelected} disabled={!selectedIds.length}>
                <TrashIcon aria-hidden="true" /> Retirer{selectedIds.length ? ` (${selectedIds.length})` : ""}
              </button>
              <button className="history-clear-all" type="button" onClick={() => setConfirmClear(true)}>Tout vider</button>
            </div>
          </div>
        ) : null}
        {confirmClear ? (
          <div className="history-clear-confirmation" role="alert">
            <InfoCircledIcon aria-hidden="true" />
            <div>
              <strong>Vider History sur cet appareil ?</strong>
              <span>Les contenus Maxi Brain, PDF/ZIP, résumés, notes et sources restent intacts.</span>
            </div>
            <div>
              <button type="button" onClick={() => setConfirmClear(false)}>Annuler</button>
              <button className="danger-button" type="button" onClick={clearHistory}>Vider History</button>
            </div>
          </div>
        ) : null}
        {entries.length > 0 ? (
          <HistoryTable
            entries={entries}
            onOpen={onOpen}
            selecting={editing}
            selectedIds={selectedIds}
            onToggle={toggleEntry}
            onRemove={(entryId) => onRemoveEntries([entryId])}
          />
        ) : (
          <div className="history-empty"><ArchiveIcon width="26" height="26" aria-hidden="true" /><strong>Aucun export terminé</strong><span>La première entrée apparaîtra après la fin de Review.</span></div>
        )}
      </section>
    </div>
  );
}
