import type { HistoryEntry } from "../session/session.types.ts";
import { CheckIcon, ChevronRightIcon, DotsHorizontalIcon, ReaderIcon, ReloadIcon, TrashIcon } from "@radix-ui/react-icons";
import { useEffect, useState } from "react";
import { IconTile } from "../../components/IconTile.tsx";
import text from "./content/fr.json";

interface HistoryTableProps {
  entries: HistoryEntry[];
  onOpen: (id: string) => void;
  selecting?: boolean;
  selectedIds?: string[];
  onToggle?: (id: string) => void;
  onRemove?: (id: string) => void;
}

export function HistoryTable({ entries, onOpen, selecting = false, selectedIds = [], onToggle, onRemove }: HistoryTableProps) {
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
    <div className={`history-table${selecting ? " is-selecting" : ""}`} aria-label={text.historiqueDesTraitements}>
      <div className="history-head" aria-hidden="true"><span>{text.source}</span><span>{text.videos}</span><span>{text.gardees}</span><span>{text.statut}</span><span /></div>
      {entries.map((entry) => {
        const selected = selectedIds.includes(entry.id);
        const activateRow = () => selecting ? onToggle?.(entry.id) : onOpen(entry.id);
        return (
        <div className={`history-item${selected ? " is-selected" : ""}`} key={entry.id}>
          <button className="history-row-main" type="button" onClick={activateRow} aria-label={selecting ? `${selected ? "Désélectionner" : "Sélectionner"} ${entry.sourceTitle}` : `Consulter ${entry.sourceTitle}`}>
            {selecting ? <span className="history-checkbox" data-selected={selected}>{selected ? <CheckIcon aria-hidden="true" /> : null}</span> : null}
            <IconTile icon={entry.active ? ReloadIcon : ReaderIcon} tone={entry.active ? "blue" : "neutral"} className="history-source-icon" />
            <span className="history-source-copy"><strong>{entry.sourceTitle}</strong><span>{entry.finishedAt ? new Date(entry.finishedAt).toLocaleString("fr-FR") : `${entry.videoCount - (entry.decisions || []).filter((item) => item.decision).length} à examiner`}</span></span>
          </button>
          <span>{entry.videoCount}</span>
          <span>{entry.keptCount}</span>
          <span className={`status-chip ${entry.active ? "active-status" : ""}`}>{entry.active ? <ReloadIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}{entry.finalStatus}</span>
          <div className="history-row-actions">
            {entry.active || !onRemove ? (
              <button type="button" onClick={() => onOpen(entry.id)} aria-label={`Ouvrir les détails de ${entry.sourceTitle}`}><ChevronRightIcon aria-hidden="true" /></button>
            ) : selecting ? (
              null
            ) : (
              <>
                <button type="button" aria-label={`Actions pour ${entry.sourceTitle}`} aria-haspopup="menu" aria-expanded={openMenuId === entry.id} onClick={() => setOpenMenuId((current) => current === entry.id ? null : entry.id)}><DotsHorizontalIcon aria-hidden="true" /></button>
                {openMenuId === entry.id ? (
                  <div className="history-row-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onOpen(entry.id); }}><ReaderIcon aria-hidden="true" /> {text.ouvrirLeRecu}</button>
                    <button className="danger" type="button" role="menuitem" onClick={() => { setOpenMenuId(null); onRemove(entry.id); }}><TrashIcon aria-hidden="true" /> {text.retirerDeHistory}</button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      );})}
    </div>
  );
}
