import type { HistoryEntry } from "../session/session.types.ts";

export interface HistoryGroup {
  label: string;
  entries: HistoryEntry[];
}

const DAY = 86_400_000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const capital = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);

function groupLabel(finishedAt: string | null, now: Date): string {
  const date = finishedAt ? new Date(finishedAt) : null;
  if (!date || Number.isNaN(date.getTime())) return "Sans date";
  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days === 0) return "Aujourd’hui";
  if (days === 1) return "Hier";
  return capital(date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
}

/** Range les reçus par jour récent, puis par mois, sans changer leur ordre. */
export function groupHistory(entries: HistoryEntry[], now = new Date()): HistoryGroup[] {
  const groups: HistoryGroup[] = [];
  for (const entry of entries) {
    const label = groupLabel(entry.finishedAt, now);
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}

/** Heure pour un reçu récent, jour pour les autres. */
export function entryMoment(finishedAt: string | null, now = new Date()): string {
  const date = finishedAt ? new Date(finishedAt) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return startOfDay(now) - startOfDay(date) <= DAY
    ? date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

export function entrySummary(entry: HistoryEntry): string {
  const parts = [`${entry.keptCount} gardée${entry.keptCount > 1 ? "s" : ""} sur ${entry.videoCount}`];
  if (entry.failedCount) parts.push(`${entry.failedCount} en échec`);
  if (entry.destination) parts.push(entry.destination);
  return parts.join(" · ");
}
