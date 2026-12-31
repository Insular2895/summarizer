import { useEffect } from "react";
import type { SessionState } from "./useSessionState.ts";

export function useAmbientParallax(session: SessionState) {
  const {
    ambientBackgroundRef,
    reducedMotion,
  } = session;

  useEffect(() => {
    const background = ambientBackgroundRef.current;
    if (!background || reducedMotion) return undefined;

    let animationFrame: number | null = null;
    const moveWithPointer = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== "mouse") return;
      const horizontal = ((event.clientX / Math.max(window.innerWidth, 1)) - 0.5) * 18;
      const vertical = ((event.clientY / Math.max(window.innerHeight, 1)) - 0.5) * 12;
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        background.style.setProperty("--ambient-parallax-x", `${horizontal.toFixed(2)}px`);
        background.style.setProperty("--ambient-parallax-y", `${vertical.toFixed(2)}px`);
      });
    };
    const resetPointer = () => {
      background.style.setProperty("--ambient-parallax-x", "0px");
      background.style.setProperty("--ambient-parallax-y", "0px");
    };

    window.addEventListener("pointermove", moveWithPointer, { passive: true });
    window.addEventListener("blur", resetPointer);
    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      window.removeEventListener("pointermove", moveWithPointer);
      window.removeEventListener("blur", resetPointer);
    };
  }, [reducedMotion]);
}
