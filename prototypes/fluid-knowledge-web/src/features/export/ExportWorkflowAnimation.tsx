import type { ExportStatus } from "./export.types.ts";
import { useEffect, useState } from "react";
import { ReloadIcon } from "../../components/icons.tsx";
import { motion, useReducedMotion } from "motion/react";
import "../../styles/export-workflow.css";
import text from "./content/fr.json";
import { STATUS_COPY } from "./exportStatusCopy.ts";
import { WorkflowIllustration } from "./WorkflowIllustration.tsx";

const DEMO_TIMELINE: { at: number; status: ExportStatus }[] = [
  { at: 0, status: "preparing" },
  { at: 1_500, status: "processing" },
  { at: 4_600, status: "success" },
  { at: 6_500, status: "preparing" },
];

function normalizedFormat(format?: string | null) {
  const value = String(format || "PDF").trim();
  if (!value) return "PDF";
  if (value.toLowerCase() === "zip") return "ZIP Markdown";
  if (value.toLowerCase() === "maxi-brain") return "Maxi Brain";
  return value.toUpperCase();
}

function useDemoStatus(enabled: boolean, playing: boolean) {
  const [status, setStatus] = useState<ExportStatus>("preparing");
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (!enabled || !playing) return undefined;
    setStatus("preparing");
    const timers = DEMO_TIMELINE.slice(1).map(({ at, status: nextStatus }) => window.setTimeout(() => {
      setStatus(nextStatus);
    }, at));
    timers.push(window.setTimeout(() => {
      setStatus("preparing");
      setCycle((current) => current + 1);
    }, 7_000));
    return () => timers.forEach(window.clearTimeout);
  }, [cycle, enabled, playing]);

  return status;
}

interface ExportWorkflowAnimationProps {
  mode?: "live" | "demo";
  status?: ExportStatus;
  progress?: number | null;
  cardCount?: number;
  format?: string | null;
  fileName?: string;
  message?: string;
  demoPlaying?: boolean;
  onDownload?: () => void;
  onRetry?: () => void;
  onContinue?: () => void;
  onDismiss?: () => void;
}

export function ExportWorkflowAnimation({
  mode = "live",
  status = "idle",
  progress = null,
  cardCount = 0,
  format = "PDF",
  fileName = "",
  message = "",
  demoPlaying = true,
  onDownload,
  onRetry,
  onContinue,
  onDismiss,
}: ExportWorkflowAnimationProps) {
  const reducedMotion = useReducedMotion();
  const demoStatus = useDemoStatus(mode === "demo", demoPlaying);
  const activeStatus = mode === "demo" ? demoStatus : status;
  const safeStatus: ExportStatus = STATUS_COPY[activeStatus] ? activeStatus : "idle";
  const copy = STATUS_COPY[safeStatus] ?? STATUS_COPY.idle;
  const numericProgress = progress !== null && Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : null;
  const showProgress = safeStatus === "processing";
  const formatName = normalizedFormat(format);
  const countLabel = `${cardCount} knowledge card${cardCount === 1 ? "" : "s"} · ${formatName}`;

  return (
    <section
      className={`export-workflow-card is-${safeStatus}`}
      data-testid="export-workflow-animation"
      data-status={safeStatus}
      aria-labelledby="export-workflow-title"
    >
      <WorkflowIllustration status={safeStatus} reducedMotion={reducedMotion} />

      <div className="export-workflow-copy" aria-live="polite" aria-atomic="true">
        <motion.p key={`${safeStatus}-eyebrow`} className="export-workflow-eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{copy.eyebrow}</motion.p>
        <motion.h2 key={`${safeStatus}-title`} id="export-workflow-title" initial={reducedMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>{copy.title}</motion.h2>
        <p>{countLabel}</p>
        {fileName && safeStatus === "success" ? <small>{fileName}</small> : null}
        {message && ["error", "cancelled"].includes(safeStatus) ? <small className="export-workflow-message">{message}</small> : null}
      </div>

      <div className={`export-progress-slot ${showProgress ? "is-visible" : ""}`} aria-hidden={!showProgress}>
        <div
          className="export-progress-track"
          role={showProgress ? "progressbar" : undefined}
          aria-label={showProgress ? "Construction du document" : undefined}
          aria-valuemin={showProgress ? 0 : undefined}
          aria-valuemax={showProgress ? 100 : undefined}
          aria-valuenow={showProgress && numericProgress !== null ? Math.round(numericProgress) : undefined}
        >
          <motion.span
            className={numericProgress === null ? "is-indeterminate" : ""}
            initial={false}
            animate={numericProgress === null
              ? reducedMotion ? { x: "44%", width: "42%" } : { x: ["-70%", "245%"], width: "34%" }
              : { x: "0%", width: `${numericProgress}%` }}
            transition={numericProgress === null && !reducedMotion
              ? { duration: 1.45, repeat: Infinity, ease: "easeInOut" }
              : { duration: reducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>

      {mode === "live" && (safeStatus === "success" || safeStatus === "error" || safeStatus === "cancelled") ? (
        <div className="export-workflow-actions">
          {safeStatus === "success" && onDownload ? <button type="button" onClick={onDownload}>{text.telecharger}</button> : null}
          {safeStatus === "success" && onContinue ? <button type="button" className="primary-workflow-action" onClick={onContinue}>{text.voirLeRecu}</button> : null}
          {(safeStatus === "error" || safeStatus === "cancelled") && onDismiss ? <button type="button" onClick={onDismiss}>{text.retour}</button> : null}
          {(safeStatus === "error" || safeStatus === "cancelled") && onRetry ? <button type="button" className="primary-workflow-action" onClick={onRetry}><ReloadIcon /> {text.reessayer}</button> : null}
        </div>
      ) : null}
    </section>
  );
}
