import type { HistoryEntry } from "../session/session.types.ts";
import { CheckIcon, DotsHorizontalIcon } from "../../components/icons.tsx";
import { useEffect, useState } from "react";
import { entryMoment, entrySummary } from "./historyGroups.ts";
import text from "./content/fr.json";

interface HistoryListProps {
  entries: HistoryEntry[];
  onOpen: (id: string) => void;
  selecting: boolean;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}

export function HistoryList({ entries, onOpen, selecting, selectedIds, onToggle, onRemove }: HistoryListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuId) return undefined;
    const closeMenu = (event: PointerEvent) => {
      if (!(event.target as Element).closest(".history-row-actions")) setOpenMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenuId]);

  useEffect(() => setOpenMenuId(null), [selecting]);

  return (
    <ul className="history-list">
      {entries.map((entry) => {
        const selected = selectedIds.includes(entry.id);
        const action = selecting ? selected ? "Désélectionner" : "Sélectionner" : "Consulter";
        return (
          <li className="history-row" data-selected={selected} key={entry.id}>
            <button className="history-row-main" type="button" onClick={() => selecting ? onToggle(entry.id) : onOpen(entry.id)} aria-label={`${action} ${entry.sourceTitle}`}>
              {selecting ? <span className="history-checkbox" data-selected={selected}>{selected ? <CheckIcon aria-hidden="true" /> : null}</span> : null}
              <span className="history-row-copy"><strong>{entry.sourceTitle}</strong><span>{entrySummary(entry)}</span></span>
              <time dateTime={entry.finishedAt ?? undefined}>{entryMoment(entry.finishedAt)}</time>
            </button>
            {selecting ? null : (
              <div className="history-row-actions">
                <button type="button" aria-label={`Actions pour ${entry.sourceTitle}`} aria-haspopup="menu" aria-expanded={openMenuId === entry.id} onClick={() => setOpenMenuId((current) => current === entry.id ? null : entry.id)}><DotsHorizontalIcon width={20} aria-hidden="true" /></button>
                {openMenuId === entry.id ? (
                  <div className="history-row-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onOpen(entry.id); }}>{text.ouvrirLeRecu}</button>
                    <button className="danger" type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onRemove(entry.id); }}>{text.retirerDeHistory}</button>
                  </div>
                ) : null}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
