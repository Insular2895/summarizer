import { ExclamationTriangleIcon } from "../../components/icons.tsx";
import text from "./content/fr.json";

interface QuotaDialogProps {
  onOpenSettings: () => void;
  onClose: () => void;
}

export function QuotaDialog({ onOpenSettings, onClose }: QuotaDialogProps) {
  return (
    <div className="dialog-backdrop quota-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog quota-dialog" role="alertdialog" aria-modal="true" aria-labelledby="quota-title">
        <span className="quota-icon"><ExclamationTriangleIcon width="26" height="26" aria-hidden="true" /></span>
        <p className="eyebrow">{text.usageMaximalAtteint}</p>
        <h2 id="quota-title">{text.quotaGeminiAtteint}</h2>
        <p>{text.leTraitementDesNouvellesVideos}</p>
        <div className="dialog-actions"><button type="button" onClick={onClose}>{text.continuerLire}</button><button className="primary-dialog-action" type="button" onClick={onOpenSettings}>{text.ajouterUneCleDeSecours}</button></div>
      </section>
    </div>
  );
}
