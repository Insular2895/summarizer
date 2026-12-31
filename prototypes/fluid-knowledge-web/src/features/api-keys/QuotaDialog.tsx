import { ExclamationTriangleIcon } from "@radix-ui/react-icons";

export function QuotaDialog({ onOpenSettings, onClose }) {
  return (
    <div className="dialog-backdrop quota-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog quota-dialog" role="alertdialog" aria-modal="true" aria-labelledby="quota-title">
        <span className="quota-icon"><ExclamationTriangleIcon width="26" height="26" aria-hidden="true" /></span>
        <p className="eyebrow">Usage maximal atteint</p>
        <h2 id="quota-title">Quota Gemini atteint</h2>
        <p>Le traitement des nouvelles vidéos est mis en pause, mais les cartes, notes et réponses IA déjà enregistrées restent lisibles. Le job réessaiera automatiquement, ou reprendra dès qu'une clé de secours est enregistrée.</p>
        <div className="dialog-actions"><button type="button" onClick={onClose}>Continuer à lire</button><button className="primary-dialog-action" type="button" onClick={onOpenSettings}>Ajouter une clé de secours</button></div>
      </section>
    </div>
  );
}
