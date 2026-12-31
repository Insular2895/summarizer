export type ReviewLayoutVariant = "legacy" | "integrated-card";

// `?reviewLayout=legacy` montre l'ancienne composition avec la même session.
export const REVIEW_LAYOUT_VARIANT: ReviewLayoutVariant = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("reviewLayout") === "legacy"
  ? "legacy"
  : "integrated-card";

export const IS_LEGACY_REVIEW = REVIEW_LAYOUT_VARIANT === "legacy";
