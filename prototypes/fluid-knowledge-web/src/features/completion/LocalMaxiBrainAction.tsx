import { ChevronRightIcon } from "@radix-ui/react-icons";
import { Upload } from "../../components/animate-ui/icons/upload.jsx";

export function LocalMaxiBrainAction({ exporting, onExport }) {
  return (
    <button className="export-option owner-export" type="button" onClick={() => void onExport("maxi-brain")} disabled={exporting}>
      <span className="export-icon maxi-brain-line-icon"><Upload animateOnHover size={32} aria-hidden="true" /></span>
      <span><strong>Envoyer vers Maxi Brain</strong><small>Fiches gardées et notes</small></span>
      <ChevronRightIcon aria-hidden="true" />
    </button>
  );
}
