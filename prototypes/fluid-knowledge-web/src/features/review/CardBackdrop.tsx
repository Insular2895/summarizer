import { motion, useTransform } from "motion/react";
import { useState } from "react";
import type { CardMotion } from "./review.types.ts";

// Chaque ambiance a sa dominante : deux cartes qui se suivent ne se ressemblent jamais.
const MOODS = [
  ["azure", "azure", "teal", "azure", "light", "violet", "teal", "light", "azure"],
  ["pink", "peach", "orchid", "peach", "pink", "light", "peach", "violet", "orchid"],
  ["night", "violet", "azure", "violet", "orchid", "night", "azure", "pink", "violet"],
  ["teal", "light", "azure", "peach", "teal", "peach", "light", "teal", "pink"],
  ["azure", "violet", "teal", "night", "orchid", "pink", "peach", "light", "azure"],
  ["orchid", "azure", "pink", "azure", "light", "orchid", "violet", "pink", "azure"],
];
const LAYERS = 3;
const between = (low: number, high: number) => low + Math.random() * (high - low);

function shuffled<Item>(items: Item[]): Item[] {
  const rest = [...items];
  return items.map(() => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
}

let lastMood = -1;

function nextTones() {
  const step = 1 + Math.floor(Math.random() * (MOODS.length - 1));
  lastMood = lastMood < 0 ? Math.floor(Math.random() * MOODS.length) : (lastMood + step) % MOODS.length;
  return shuffled(MOODS[lastMood]);
}

/**
 * Une masse de couleur par case d'une grille de trois sur trois, mélangées puis fondues.
 * Trois plans de profondeur : le plus proche bouge davantage.
 */
function drawLayers() {
  const halos = nextTones().map((tone, cell) => ({
    id: cell,
    tone,
    place: {
      left: `${(cell % 3) * 40 + 10 + between(-14, 14)}%`,
      top: `${Math.floor(cell / 3) * 44 + 6 + between(-14, 14)}%`,
      width: `${between(66, 104)}%`,
      height: `${between(74, 116)}%`,
      rotate: `${between(-30, 30)}deg`,
    },
  }));
  const order = shuffled(halos);
  return Array.from({ length: LAYERS }, (_, index) => ({
    id: index,
    depth: 0.12 + index * 0.16,
    entry: { x: between(-80, 80) * (index + 1), y: between(-45, 45) * (index + 1) },
    halos: order.filter((_halo, rank) => rank % LAYERS === index),
  }));
}

type LayerProps = { layer: ReturnType<typeof drawLayers>[number]; cardMotion: CardMotion };

function HaloLayer({ layer, cardMotion: { x, reducedMotion } }: LayerProps) {
  const drift = useTransform(x, (offset) => (reducedMotion ? 0 : -offset * layer.depth));
  return (
    <motion.span className="card-halo" style={{ x: drift }}>
      <motion.span
        initial={reducedMotion ? false : layer.entry}
        animate={{ x: 0, y: 0 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
      >
        {layer.halos.map((halo) => <span key={halo.id} data-tone={halo.tone} style={halo.place} />)}
      </motion.span>
    </motion.span>
  );
}

/** Fond de la partie texte : une composition nouvelle à chaque vidéo. */
export function CardBackdrop({ cardMotion }: { cardMotion: CardMotion }) {
  const [layers] = useState(drawLayers);
  return (
    <div className="card-backdrop" data-testid="card-backdrop" aria-hidden="true">
      {layers.map((layer) => <HaloLayer key={layer.id} layer={layer} cardMotion={cardMotion} />)}
    </div>
  );
}
