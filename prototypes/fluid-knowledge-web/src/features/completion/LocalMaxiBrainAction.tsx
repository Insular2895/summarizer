import { ChevronRightIcon } from "../../components/icons.tsx";
import { Upload } from "../../components/animate-ui/icons/upload.tsx";
import text from "./content/fr.json";

interface LocalMaxiBrainActionProps {
  exporting: boolean;
  onExport: (format: string) => void;
}

export function LocalMaxiBrainAction({ exporting, onExport }: LocalMaxiBrainActionProps) {
  return (
    <button className="export-option owner-export" type="button" onClick={() => void onExport("maxi-brain")} disabled={exporting}>
      <span className="export-icon maxi-brain-line-icon"><Upload animateOnHover size={32} aria-hidden="true" /></span>
      <span><strong>{text.envoyerVersMaxiBrain}</strong><small>{text.fichesGardeesEtNotes}</small></span>
      <ChevronRightIcon aria-hidden="true" />
    </button>
  );
}
