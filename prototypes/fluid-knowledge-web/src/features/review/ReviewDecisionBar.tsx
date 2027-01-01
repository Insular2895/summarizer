import { UndoIcon } from "../../components/icons.tsx";
import type { Decision } from "./review.types.ts";
import text from "./content/fr.json";

interface ReviewDecisionBarProps {
  isDeciding: boolean;
  canUndo: boolean;
  onDecide: (decision: Decision) => unknown;
  onUndo: () => void;
}

export function ReviewDecisionBar({ isDeciding, canUndo, onDecide, onUndo }: ReviewDecisionBarProps) {
  return (
    <div className="decision-row" aria-label={text.decision.label}>
      <button className="undo-button" type="button" onClick={onUndo} disabled={!canUndo || isDeciding}>
        <UndoIcon aria-hidden="true" /> {text.decision.undo}
      </button>
      <button className="decision-button discard-button" type="button" onClick={() => void onDecide("discard")} disabled={isDeciding}>
        {text.decision.discard}
      </button>
      <button className="decision-button keep-button" type="button" onClick={() => void onDecide("keep")} disabled={isDeciding}>
        {text.decision.keep}
      </button>
    </div>
  );
}
