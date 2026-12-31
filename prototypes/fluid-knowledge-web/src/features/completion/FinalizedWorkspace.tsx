import type { ReactNode } from "react";
import { Check } from "../../components/animate-ui/icons/check.tsx";
import text from "./content/fr.json";

interface FinalizedWorkspaceProps {
  onHistory: () => void;
  onHome: () => void;
  maxiBrainAction: ReactNode;
}

export function FinalizedWorkspace({ onHistory, onHome, maxiBrainAction }: FinalizedWorkspaceProps) {
  return (
    <div className="completion-page" data-testid="finalized-page">
      <section className="finalized-card">
        <span className="completion-mark completion-medallion"><Check animate animateOnHover size={76} aria-hidden="true" /></span>
        <p className="eyebrow">{text.exportConfirme}</p>
        <h1>{text.playlistArchivee}</h1>
        <p>{text.leRecuEstDisponibleDans}</p>
        <div><button type="button" onClick={onHistory}>{text.ouvrirHistory}</button><button type="button" onClick={onHome}>{text.nouvelleSource}</button></div>
      </section>
      {maxiBrainAction ? <div className="archived-export">{maxiBrainAction}</div> : null}
    </div>
  );
}
