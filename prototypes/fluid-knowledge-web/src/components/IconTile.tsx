import type { ComponentType } from "react";
interface IconTileProps {
  icon: ComponentType<{ width?: number;
  height?: number }>;
  tone?: string;
  className?: string;
  size?: number;
}

export function IconTile({ icon: Icon, tone = "neutral", className = "", size = 18 }: IconTileProps) {
  return (
    <span className={`ui-icon-tile ${tone}${className ? ` ${className}` : ""}`} aria-hidden="true">
      <Icon width={size} height={size} />
    </span>
  );
}
