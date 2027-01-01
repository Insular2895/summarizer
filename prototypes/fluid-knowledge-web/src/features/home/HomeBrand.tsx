import summarizLogo from "../../assets/summariz-logo.svg";
import text from "./content/fr.json";

interface HomeBrandProps {
  onClick: () => void;
  current: boolean;
}

export function HomeBrand({ onClick, current }: HomeBrandProps) {
  return (
    <button
      className="brand-lockup"
      type="button"
      onClick={onClick}
      aria-label={text.summarizAccueil}
      aria-current={current ? "page" : undefined}
    >
      <span className="brand-mark" aria-hidden="true">
        <img src={summarizLogo} alt="" draggable="false" />
      </span>
      <span className="brand-copy"><strong>{text.summariz}</strong></span>
    </button>
  );
}
