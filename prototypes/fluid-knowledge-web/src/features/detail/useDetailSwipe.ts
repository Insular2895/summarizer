import type { PointerEvent, SyntheticEvent } from "react";
import type { DetailDialogProps, DetailSwipe } from "./detail.types.ts";
import type { Decision } from "../review/review.types.ts";
import { useCallback, useEffect, useRef, useState } from "react";

export function useDetailSwipe({ video, isDeciding, onAnnounce, onSwipeDecision, reducedMotion }: Pick<DetailDialogProps, "video" | "isDeciding" | "onAnnounce" | "onSwipeDecision" | "reducedMotion">) {
  const detailSwipe = useRef<DetailSwipe | null>(null);
  const detailSwipeTimer = useRef<number | null>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const suppressDetailClick = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swipeDirection, setSwipeDirection] = useState<Decision | null>(null);
  const [swipeDragging, setSwipeDragging] = useState(false);

  useEffect(() => {
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  }, [video.id]);

  useEffect(() => () => window.clearTimeout(detailSwipeTimer.current ?? undefined), []);

  const commitDetailDecision = useCallback((decision: Decision) => {
    if (isDeciding || detailSwipeTimer.current) return;
    detailSwipe.current = null;
    setSwipeDragging(false);
    setSwipeDirection(decision);
    setSwipeOffset((decision === "keep" ? 1 : -1) * Math.min(window.innerWidth * 0.72, 760));
    onAnnounce(`${video.title} — ${decision === "keep" ? "gardée" : "écartée"} depuis la fiche.`);
    detailSwipeTimer.current = window.setTimeout(() => {
      detailSwipeTimer.current = null;
      onSwipeDecision(decision);
      setSwipeOffset(0);
      setSwipeDirection(null);
    }, reducedMotion ? 0 : 300);
  }, [isDeciding, onAnnounce, onSwipeDecision, reducedMotion, video.title]);

  useEffect(() => {
    const handleDetailKeyDown = (event: KeyboardEvent) => {
      if (isDeciding || detailSwipeTimer.current || event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("button, a, input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const scrollArea = target?.closest(".note-panel-body") ?? detailScrollRef.current;
        scrollArea?.scrollBy({
          top: event.key === "ArrowDown" ? 72 : -72,
          behavior: reducedMotion ? "auto" : "smooth",
        });
        return;
      }
      if (event.repeat) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        commitDetailDecision(event.key === "ArrowRight" ? "keep" : "discard");
      }
    };
    window.addEventListener("keydown", handleDetailKeyDown);
    return () => window.removeEventListener("keydown", handleDetailKeyDown);
  }, [commitDetailDecision, isDeciding, reducedMotion]);

  const startDetailSwipe = (event: PointerEvent<HTMLElement>) => {
    if (isDeciding || detailSwipeTimer.current || !event.isPrimary || event.button > 0) return;
    const selection = window.getSelection();
    const pointerTarget = event.target instanceof Element ? event.target : null;
    const selectionTarget = pointerTarget && !pointerTarget.closest(".reading-header")
      ? pointerTarget.closest("input, textarea, [contenteditable='true'], .selectable-summary, .transcript-placeholder, .chat-message, .selected-excerpt, p, li, blockquote, pre, code, h1, h2, h3, h4, td, th")
      : null;
    suppressDetailClick.current = false;
    detailSwipe.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: performance.now(),
      selectionTarget,
      initialSelection: selection?.toString() || "",
      initialInputSelection: selectionTarget instanceof HTMLInputElement || selectionTarget instanceof HTMLTextAreaElement
        ? `${selectionTarget.selectionStart}:${selectionTarget.selectionEnd}`
        : null,
      lock: "pending",
    };
  };

  const selectionChangedDuringGesture = (swipe: DetailSwipe, root: HTMLElement) => {
    const target = swipe.selectionTarget;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return `${target.selectionStart}:${target.selectionEnd}` !== swipe.initialInputSelection
        && target.selectionStart !== target.selectionEnd;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.anchorNode) return false;
    const selectionInsideDialog = root.contains(selection.anchorNode)
      || (selection.focusNode ? root.contains(selection.focusNode) : false);
    return selectionInsideDialog && selection.toString() !== swipe.initialSelection;
  };

  const lockDetailSelection = () => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.lock === "horizontal") return;
    swipe.lock = "selection";
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const moveDetailSwipe = (event: PointerEvent<HTMLElement>) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId || swipe.lock === "vertical" || swipe.lock === "selection") return;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    if (swipe.lock === "pending") {
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 10) return;
      const absoluteX = Math.abs(deltaX);
      const absoluteY = Math.abs(deltaY);
      if (absoluteY >= absoluteX * 1.12) {
        swipe.lock = "vertical";
        return;
      }

      const elapsed = Math.max(performance.now() - swipe.startedAt, 1);
      const horizontalIntent = absoluteX > absoluteY * 1.35;
      const averageVelocity = absoluteX / elapsed;
      const fastTextFlick = swipe.pointerType === "touch"
        ? horizontalIntent && absoluteX >= 18 && elapsed <= 260
        : horizontalIntent && absoluteX >= 34 && elapsed <= 180 && averageVelocity >= 0.62;

      if (swipe.selectionTarget && !fastTextFlick) {
        if (selectionChangedDuringGesture(swipe, event.currentTarget)) {
          lockDetailSelection();
          return;
        }
        if (elapsed < 180 || absoluteX < 52) return;
        if (!horizontalIntent) return;
      }

      swipe.lock = "horizontal";
      suppressDetailClick.current = true;
      window.getSelection()?.removeAllRanges();
      setSwipeDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    event.preventDefault();
    const maximum = Math.min(window.innerWidth * 0.42, 320);
    setSwipeOffset(Math.max(-maximum, Math.min(maximum, deltaX)));
    setSwipeDirection(deltaX > 0 ? "keep" : "discard");
  };

  const finishDetailSwipe = (event: PointerEvent<HTMLElement>) => {
    const swipe = detailSwipe.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    detailSwipe.current = null;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    const threshold = Math.min(120, window.innerWidth * 0.22);
    const shouldDecide = swipe.lock === "horizontal"
      && Math.abs(deltaX) >= threshold
      && Math.abs(deltaX) > Math.abs(deltaY) * 1.25;
    setSwipeDragging(false);

    if (!shouldDecide) {
      setSwipeOffset(0);
      setSwipeDirection(null);
      return;
    }

    commitDetailDecision(deltaX > 0 ? "keep" : "discard");
  };

  const cancelDetailSwipe = () => {
    detailSwipe.current = null;
    suppressDetailClick.current = false;
    setSwipeOffset(0);
    setSwipeDirection(null);
    setSwipeDragging(false);
  };

  const suppressClickAfterDetailSwipe = (event: SyntheticEvent) => {
    if (!suppressDetailClick.current) return;
    suppressDetailClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const swipeRotation = Math.max(-7, Math.min(7, swipeOffset / 20));
  const swipeTintOpacity = Math.min(0.72, Math.abs(swipeOffset) / 320 * 0.72);

  return { detailScrollRef, swipeOffset, swipeDirection, swipeDragging, swipeRotation, swipeTintOpacity, startDetailSwipe, moveDetailSwipe, finishDetailSwipe, cancelDetailSwipe, suppressClickAfterDetailSwipe };
}
