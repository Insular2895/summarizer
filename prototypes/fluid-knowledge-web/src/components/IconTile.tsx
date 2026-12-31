export function IconTile({ icon: Icon, tone = "neutral", className = "", size = 18 }) {
  return (
    <span className={`ui-icon-tile ${tone}${className ? ` ${className}` : ""}`} aria-hidden="true">
      <Icon width={size} height={size} />
    </span>
  );
}
