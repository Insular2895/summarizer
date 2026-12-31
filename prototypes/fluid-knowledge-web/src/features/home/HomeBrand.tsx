import summarizLogo from "../../assets/summariz-logo.svg";

export function HomeBrand({ onClick, current }) {
  return (
    <button
      className="brand-lockup"
      type="button"
      onClick={onClick}
      aria-label="Summariz, accueil"
      aria-current={current ? "page" : undefined}
    >
      <span className="brand-mark" aria-hidden="true">
        <img src={summarizLogo} alt="" draggable="false" />
      </span>
      <span className="brand-copy"><strong>Summariz</strong></span>
    </button>
  );
}
