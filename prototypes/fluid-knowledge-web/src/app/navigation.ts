import type { Section } from "../features/session/session.types.ts";
import { CardStackIcon, ClockIcon } from "@radix-ui/react-icons";
import { REMOTE_PREVIEW } from "./config.ts";

export const navigation: { id: Section; label: string; icon: typeof CardStackIcon }[] = [
  { id: "review", label: "Review", icon: CardStackIcon },
  { id: "history", label: "History", icon: ClockIcon },
];

export function sectionFromUrl(): Section {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "home" || view === "history" || view === "review") return view;
  return REMOTE_PREVIEW ? "home" : "review";
}
