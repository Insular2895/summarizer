import { startTransition, useEffect, useLayoutEffect, useRef, useState } from "react";

interface SlideSelectorProps<Id extends string> {
  label: string;
  items: { id: Id; label: string }[];
  value: Id;
  onChange: (id: Id) => void;
  /** Onglets d'un panneau : préfixe des identifiants et panneau commandé. Sans lui, c'est une navigation. */
  tabs?: { prefix: string; panel: string };
}

/** Pose le carré de couleur sur le bouton choisi. Le bord qui mène part plus vite que celui qui suit. */
function placeShape(box: HTMLElement, index: number) {
  const button = box.querySelectorAll<HTMLElement>("button")[index];
  if (!button) return;
  const left = button.offsetLeft;
  const before = parseFloat(box.style.getPropertyValue("--slide-left"));
  if (before !== left) box.dataset.direction = left > before ? "right" : "left";
  box.style.setProperty("--slide-left", `${left}px`);
  box.style.setProperty("--slide-right", `${box.clientWidth - left - button.offsetWidth}px`);
}

/** Barre de choix : un carré de couleur glisse d'un mot à l'autre dès le clic, sans attendre la page suivante. */
export function SlideSelector<Id extends string>({ label, items, value, onChange, tabs }: SlideSelectorProps<Id>) {
  const [chosen, setChosen] = useState(value);
  const box = useRef<HTMLElement>(null);
  const position = Math.max(0, items.findIndex(({ id }) => id === chosen));

  useEffect(() => setChosen(value), [value]);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    placeShape(element, position);
    // La police et la largeur de l'écran changent la taille des mots.
    const observer = new ResizeObserver(() => placeShape(element, position));
    observer.observe(element);
    return () => observer.disconnect();
  }, [position]);
  useEffect(() => {
    // La première pose est immédiate ; seuls les choix suivants glissent.
    const frame = requestAnimationFrame(() => box.current?.setAttribute("data-ready", ""));
    return () => cancelAnimationFrame(frame);
  }, []);

  const choose = (id: Id) => {
    setChosen(id);
    startTransition(() => onChange(id));
  };
  const Box = tabs ? "div" : "nav";
  return (
    <Box ref={(element: HTMLElement | null) => { box.current = element; }} className="slide-selector" role={tabs ? "tablist" : undefined} aria-label={label}>
      {items.map((item) => {
        const current = item.id === chosen;
        const role = tabs
          ? { role: "tab", id: `${tabs.prefix}-${item.id}`, "aria-controls": tabs.panel, "aria-selected": current }
          : { "aria-current": current ? "page" as const : undefined };
        return <button key={item.id} type="button" onClick={() => choose(item.id)} {...role}>{item.label}</button>;
      })}
      <span className="slide-selector-shape" aria-hidden="true">
        {items.map((item) => <span key={item.id} data-label={item.label} />)}
      </span>
    </Box>
  );
}
