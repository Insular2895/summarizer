import { animate } from "motion/react";
import { Check } from "../../components/animate-ui/icons/check.jsx";

export function FinalizedWorkspace({ onHistory, onHome, maxiBrainAction }) {
  return (
    <div className="completion-page" data-testid="finalized-page">
      <section className="finalized-card">
        <span className="completion-mark completion-medallion"><Check animate animateOnHover size={76} aria-hidden="true" /></span>
        <p className="eyebrow">Export confirmé</p>
        <h1>Playlist archivée</h1>
        <p>Le reçu est disponible dans History. Les fichiers exportés restent indépendants de l'entrée d'historique.</p>
        <div><button type="button" onClick={onHistory}>Ouvrir History</button><button type="button" onClick={onHome}>Nouvelle source</button></div>
      </section>
      {maxiBrainAction ? <div className="archived-export">{maxiBrainAction}</div> : null}
    </div>
  );
}
