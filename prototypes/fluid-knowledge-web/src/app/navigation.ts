import { CardStackIcon, ClockIcon } from "@radix-ui/react-icons";
import { REMOTE_PREVIEW } from "./config.ts";

export const navigation = [
  { id: "review", label: "Review", icon: CardStackIcon },
  { id: "history", label: "History", icon: ClockIcon },
];

export function sectionFromUrl() {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "home" || view === "history" || view === "review") return view;
  return REMOTE_PREVIEW ? "home" : "review";
}
