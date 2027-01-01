import { useEffect } from "react";
import type { SessionState } from "./useSessionState.ts";
import type { Decisions } from "./useDecisions.ts";

export function useReviewKeyboard(session: SessionState & Decisions) {
  const {
    activeVideo,
    decide,
    detailOpen,
    finalized,
    isDeciding,
    reviewComplete,
    section,
    selectedHistoryId,
    setDetailOpen,
    setDetailTab,
    setSelectedHistoryId,
    undo,
  } = session;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && detailOpen) {
        setDetailOpen(false);
        return;
      }
      if (event.key === "Escape" && selectedHistoryId) {
        setSelectedHistoryId(null);
        return;
      }
      if (section !== "review" || selectedHistoryId || isDeciding || reviewComplete || finalized || !activeVideo) return;
      const interactiveTarget = event.target instanceof Element
        && event.target.closest("button, a, input, textarea, select, [contenteditable='true']");
      if (interactiveTarget) return;
      if (detailOpen) return;

      if (event.altKey || event.metaKey || event.ctrlKey) {
        if (!event.altKey && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
          event.preventDefault();
          undo();
        }
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        setDetailTab("summary");
        setDetailOpen(true);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        void decide("keep");
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        void decide("discard");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeVideo, decide, detailOpen, finalized, isDeciding, reviewComplete, section, selectedHistoryId, undo]);
}
