import { CheckCircledIcon, CrossCircledIcon, FileTextIcon } from "../../components/icons.tsx";
import { SiGooglegemini } from "react-icons/si";
import type { ReviewMemoryState } from "./review.types.ts";
import text from "./content/fr.json";

export function ReviewMemory({ activeDecision, hasSavedNote, hasSavedDeepDive }: ReviewMemoryState) {
  if (!activeDecision && !hasSavedNote && !hasSavedDeepDive) return null;
  return (
    <div className="review-memory" aria-label={text.memory.label}>
      {activeDecision === "keep" ? <span data-kind="keep"><CheckCircledIcon aria-hidden="true" /> {text.memory.kept}</span> : null}
      {activeDecision === "discard" ? <span data-kind="discard"><CrossCircledIcon aria-hidden="true" /> {text.memory.discarded}</span> : null}
      {hasSavedNote ? <span><FileTextIcon aria-hidden="true" /> {text.memory.note}</span> : null}
      {hasSavedDeepDive ? <span><SiGooglegemini aria-hidden="true" /> {text.memory.deepDive}</span> : null}
    </div>
  );
}
