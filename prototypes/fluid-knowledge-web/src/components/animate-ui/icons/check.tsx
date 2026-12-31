import type { AnimatedIconProps } from "./icon.types.ts";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

// Adapted from Animate UI's MIT-licensed Lucide Check registry component.
// Source: https://github.com/imskyleen/animate-ui/tree/main/apps/v2/registry/icons/check
export function Check({
  animate = false,
  animateOnHover = false,
  size = 28,
  onMouseEnter,
  ...props
}: AnimatedIconProps) {
  const reducedMotion = useReducedMotion();
  const [hoverReplay, setHoverReplay] = useState(0);
  const shouldDraw = Boolean(animate || hoverReplay);

  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        if (animateOnHover && !reducedMotion) setHoverReplay((current) => current + 1);
      }}
      {...props}
    >
      <motion.path
        key={`${animate ? "automatic" : "rest"}-${hoverReplay}`}
        d="m4 12 5 5L20 6"
        initial={reducedMotion || !shouldDraw
          ? { pathLength: 1, opacity: 1, scale: 1 }
          : { pathLength: 0, opacity: 0, scale: 1 }}
        animate={reducedMotion
          ? { pathLength: 1, opacity: 1, scale: 1 }
          : { pathLength: 1, opacity: 1, scale: [1, 1.1, 1] }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.6, ease: "easeInOut" }}
      />
    </motion.svg>
  );
}

