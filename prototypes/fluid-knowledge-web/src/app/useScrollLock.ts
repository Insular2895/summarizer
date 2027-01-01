import { useEffect } from "react";
import type { SessionState } from "./useSessionState.ts";

export function useScrollLock(session: SessionState) {
  const {
    hasOpenDialog,
  } = session;

  useEffect(() => {
    if (!hasOpenDialog) return undefined;

    const body = document.body;
    const scrollY = window.scrollY;
    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const previousStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;

    return () => {
      Object.assign(body.style, previousStyles);
      window.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
    };
  }, [hasOpenDialog]);
}
