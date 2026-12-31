import type { MouseEvent } from "react";
import type { SVGMotionProps } from "motion/react";

export interface AnimatedIconProps extends Omit<SVGMotionProps<SVGSVGElement>, "animate" | "onMouseEnter"> {
  onMouseEnter?: (event: MouseEvent<SVGSVGElement>) => void;
  animate?: boolean;
  animateOnHover?: boolean;
  size?: number;
}
