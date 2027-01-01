import { type KeyboardEvent, type MouseEvent, useRef } from "react";
import { Cross1Icon, MagnifyingGlassIcon } from "../../components/icons.tsx";
import text from "./content/fr.json";

interface LinkFieldProps {
  value: string;
  onChange: (value: string) => void;
  processing: boolean;
  disabled: boolean;
  invalid: boolean;
  /** Une erreur affichée garde le champ ouvert. */
  keepOpen: boolean;
  describedBy?: string;
}

/** Un clic sur un bouton ne doit pas retirer le curseur du champ : il se refermerait sous le doigt. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/** La loupe ouvre le champ tant qu'il est vide ; avec un lien, elle se colore et lance l'analyse, comme Entrée. */
function Lens({ filled, processing, disabled, onOpen }: { filled: boolean; processing: boolean; disabled: boolean; onOpen: () => void }) {
  const icon = <span><MagnifyingGlassIcon width="22" strokeWidth={2} aria-hidden="true" /></span>;
  if (processing) return <button className="link-field-lens" type="submit" data-ready disabled aria-busy aria-label={text.analyseEnCours}>{icon}</button>;
  return filled
    ? <button className="link-field-lens" type="submit" data-ready disabled={disabled} aria-label={text.lancerAnalyse} onMouseDown={keepFocus}>{icon}</button>
    : <button className="link-field-lens" type="button" tabIndex={-1} aria-label={text.ouvrirLeChamp} onMouseDown={keepFocus} onClick={onOpen}>{icon}</button>;
}

/** Champ du lien : une capsule avec sa phrase au repos, qui s'ouvre des deux côtés quand on l'utilise. */
export function LinkField({ value, onChange, processing, disabled, invalid, keepOpen, describedBy }: LinkFieldProps) {
  const field = useRef<HTMLInputElement>(null);
  // Dans le même geste que le clic, sinon un téléphone n'ouvre pas son clavier.
  const focusField = () => field.current?.focus({ preventScroll: true });
  const clear = () => {
    onChange("");
    focusField();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || processing) return;
    event.preventDefault();
    if (value) clear();
    else field.current?.blur();
  };

  return (
    <div className="link-field" data-open={Boolean(value) || keepOpen || processing} onKeyDown={escape}>
      <Lens filled={Boolean(value)} processing={processing} disabled={disabled} onOpen={focusField} />
      <input
        ref={field}
        id="source-url"
        name="source-url"
        type="url"
        inputMode="url"
        enterKeyHint="go"
        autoComplete="url"
        required
        readOnly={processing}
        value={value}
        aria-label={text.urlYoutube}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        placeholder={text.colleTonLienYoutube}
      />
      {value && !processing ? (
        <button className="link-field-clear" type="button" aria-label={text.effacerLeLien} onMouseDown={keepFocus} onClick={clear}>
          <Cross1Icon width="16" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
