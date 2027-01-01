import type { Section } from "../features/session/session.types.ts";
import { REMOTE_PREVIEW } from "./config.ts";

export const navigation: { id: Section; label: string }[] = [
  { id: "home", label: "Accueil" },
  { id: "review", label: "Review" },
  { id: "history", label: "History" },
];

export function sectionFromUrl(): Section {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "home" || view === "history" || view === "review") return view;
  return REMOTE_PREVIEW ? "home" : "review";
}
