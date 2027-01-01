import type { CardDragEnd, Decision } from "../features/review/review.types.ts";
import { animate } from "motion/react";
import { useCallback } from "react";
import type { SessionState } from "./useSessionState.ts";

export function useDecisions(session: SessionState) {
  const {
    activeVideo,
    finalized,
    isDeciding,
    lastDecision,
    playlistProcessing,
    reducedMotion,
    reviewComplete,
    sessionHydrated,
    setAnnouncement,
    setDecisions,
    setExportState,
    setIsDeciding,
    setLastDecision,
    setPendingExportReceiptId,
    setReviewingSavedCards,
    setVideoIndex,
    videoIndex,
    videos,
    x,
  } = session;

  const returnCard = useCallback(() => {
    animate(
      x,
      0,
      reducedMotion
        ? { duration: 0.1 }
        : { duration: 0.28, ease: [0.4, 0, 0.2, 1] },
    );
  }, [reducedMotion, x]);

  const decide = useCallback(async (decision: Decision, options: { animateCard?: boolean } = {}) => {
    if (!activeVideo || !sessionHydrated || isDeciding || reviewComplete || finalized) return;
    setIsDeciding(true);
    const direction = decision === "keep" ? 1 : -1;

    if (options.animateCard !== false) {
      await animate(
        x,
        direction * 920,
        reducedMotion
          ? { duration: 0.12 }
          : { duration: 0.34, ease: [0.4, 0, 0.2, 1] },
      );
    }

    setDecisions((current) => {
      const next = [...current];
      next[videoIndex] = decision;
      return next;
    });
    setLastDecision({ index: videoIndex, decision });
    setAnnouncement(`${activeVideo.title} — ${decision === "keep" ? "gardée" : "écartée"}`);
    const nextIndex = Math.min(videoIndex + 1, videos.length);
    setVideoIndex(nextIndex);
    if (nextIndex >= videos.length && playlistProcessing) setReviewingSavedCards(false);
    x.set(0);
    setIsDeciding(false);
  }, [activeVideo, finalized, isDeciding, playlistProcessing, reducedMotion, reviewComplete, sessionHydrated, videoIndex, videos.length, x]);

  // La dernière décision, sinon la carte d'avant : on peut remonter toute la pile, même après un rechargement.
  const undoIndex = lastDecision?.index ?? videoIndex - 1;
  const canUndo = undoIndex >= 0 && Boolean(videos[undoIndex]);

  const undo = useCallback(() => {
    if (!canUndo || isDeciding) return;
    setDecisions((current) => {
      const next = [...current];
      next[undoIndex] = null;
      return next;
    });
    setVideoIndex(undoIndex);
    setAnnouncement(`Décision annulée pour ${videos[undoIndex].title}`);
    setLastDecision(null);
    setExportState({ status: "idle", format: null, fileName: "", progress: null, message: "" });
    setPendingExportReceiptId(null);
    x.set(0);
  }, [canUndo, isDeciding, undoIndex, videos, x]);

  const handleDragEnd = useCallback<CardDragEnd>((event, info) => {
    if (event.type === "pointercancel" || Math.abs(info.offset.x) <= Math.abs(info.offset.y) * 1.25) {
      returnCard();
      return;
    }
    const projected = info.offset.x + info.velocity.x * 0.14;
    if (projected > 132) void decide("keep");
    else if (projected < -132) void decide("discard");
    else returnCard();
  }, [decide, returnCard]);

  return {
    returnCard,
    decide,
    canUndo,
    undo,
    handleDragEnd,
  };
}

export type Decisions = ReturnType<typeof useDecisions>;
