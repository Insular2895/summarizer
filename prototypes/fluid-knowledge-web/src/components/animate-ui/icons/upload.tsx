import type { AnimatedIconProps } from "./icon.types.ts";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

// Adapted from Animate UI's MIT-licensed Lucide Upload registry component.
// Source: https://github.com/imskyleen/animate-ui/tree/main/apps/v2/registry/icons/upload
export function Upload({
  animate = false,
  animateOnHover = false,
  size = 28,
  onMouseEnter,
  ...props
}: AnimatedIconProps) {
  const reducedMotion = useReducedMotion();
  const [hoverReplay, setHoverReplay] = useState(0);
  const shouldMove = Boolean(animate || hoverReplay);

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
      <motion.g
        key={`upload-arrow-${hoverReplay}`}
        initial={{ y: 0 }}
        animate={reducedMotion || !shouldMove ? { y: 0 } : { y: [0, -2, 0] }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.6, ease: "easeInOut" }}
      >
        <path d="M12 3v12" />
        <path d="m17 8-5-5-5 5" />
      </motion.g>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    </motion.svg>
  );
}
