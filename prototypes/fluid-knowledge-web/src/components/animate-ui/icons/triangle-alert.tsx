import type { AnimatedIconProps } from "./icon.types.ts";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

// Adapted from Animate UI's MIT-licensed Lucide Triangle Alert registry component.
// Source: https://github.com/imskyleen/animate-ui/tree/main/apps/v2/registry/icons/triangle-alert
export function TriangleAlert({
  animate = false,
  animateOnHover = false,
  size = 28,
  onMouseEnter,
  ...props
}: AnimatedIconProps) {
  const reducedMotion = useReducedMotion();
  const [hoverReplay, setHoverReplay] = useState(0);
  const shouldAnimate = Boolean(animate || hoverReplay);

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
        key={`outline-${hoverReplay}`}
        d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
        initial={reducedMotion || !shouldAnimate ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.52, ease: "easeInOut" }}
      />
      <motion.g
        key={`mark-${hoverReplay}`}
        initial={reducedMotion || !shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 0, y: -2 }}
        animate={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: shouldAnimate ? [0, -2, 0, -0.8, 0] : 0 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.6, delay: shouldAnimate ? 0.18 : 0, ease: "easeInOut" }}
      >
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </motion.g>
    </motion.svg>
  );
}
