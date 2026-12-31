import { useEffect, useMemo, useRef, useState } from "react";
import { ReloadIcon } from "@radix-ui/react-icons";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "../../components/animate-ui/icons/check.jsx";
import { TriangleAlert } from "../../components/animate-ui/icons/triangle-alert.jsx";
import "../../styles/export-workflow.css";

const DEMO_TIMELINE = [
  { at: 0, status: "preparing" },
  { at: 1_500, status: "processing" },
  { at: 4_600, status: "success" },
  { at: 6_500, status: "preparing" },
];

const STATUS_COPY = {
  idle: { title: "Ready to export", eyebrow: "Export workflow" },
  preparing: { title: "Preparing export", eyebrow: "Collecting knowledge" },
  processing: { title: "Building document", eyebrow: "Assembling content" },
  success: { title: "Export ready", eyebrow: "Document generated" },
  error: { title: "Export interrupted", eyebrow: "Action required" },
  cancelled: { title: "Export cancelled", eyebrow: "Nothing was deleted" },
};

function normalizedFormat(format) {
  const value = String(format || "PDF").trim();
  if (!value) return "PDF";
  if (value.toLowerCase() === "zip") return "ZIP Markdown";
  if (value.toLowerCase() === "maxi-brain") return "Maxi Brain";
  return value.toUpperCase();
}

function useDemoStatus(enabled, playing) {
  const [status, setStatus] = useState("preparing");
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

function KnowledgeCard({ index, active, reducedMotion }) {
  const x = [-86, 82, -62][index];
  const y = [16, 40, 62][index];
  return (
    <motion.div
      className={`export-knowledge-card card-${index + 1}`}
      initial={reducedMotion ? false : { opacity: 0, x: x * 1.25, y: y + 34, scale: 0.82 }}
      animate={{
        opacity: active ? 0.9 - index * 0.12 : 0,
        x: active ? x : x * 0.4,
        y: active ? y : 84,
        scale: active ? 1 - index * 0.035 : 0.84,
      }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 0, y: 76, scale: 0.72 }}
      transition={reducedMotion
        ? { duration: 0.12 }
        : { type: "spring", stiffness: 245, damping: 27, delay: index * 0.09 }}
    >
      <svg viewBox="0 0 116 76" role="presentation">
        <defs>
          <linearGradient id={`card-fill-${index}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgba(255,255,255,.96)" />
            <stop offset="1" stopColor="rgba(229,238,251,.78)" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="114" height="74" rx="10" fill={`url(#card-fill-${index})`} stroke="rgba(124,143,170,.28)" />
        <rect x="12" y="14" width="28" height="25" rx="6" fill={index === 1 ? "#dce9ff" : "#e8eef7"} />
        <path d={index === 1 ? "M15 34l7-7 6 5 5-7 5 9" : "M16 33l6-6 5 4 5-8 6 10"} fill="none" stroke={index === 1 ? "#1768f2" : "#8795aa"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="48" y="16" width="52" height="5" rx="2.5" fill="#8d99aa" opacity=".7" />
        <rect x="48" y="28" width="43" height="4" rx="2" fill="#b4bdc9" />
        <rect x="12" y="50" width="88" height="4" rx="2" fill="#c1c8d2" />
        <rect x="12" y="60" width="66" height="4" rx="2" fill="#d1d6de" />
      </svg>
    </motion.div>
  );
}

function DocumentObject({ status, reducedMotion }) {
  const building = status === "processing";
  const preparing = status === "preparing" || status === "idle";
  return (
    <motion.div
      className="export-document-object"
      initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.94 }}
      animate={{
        opacity: 1,
        y: reducedMotion ? 0 : preparing ? [2, -3, 2] : 0,
        scale: building ? 1.025 : 1,
      }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.76 }}
      transition={preparing && !reducedMotion
        ? { y: { duration: 3.2, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: 0.3 }, scale: { duration: 0.35 } }
        : { type: "spring", stiffness: 260, damping: 28 }}
    >
      <svg viewBox="0 0 190 224" role="presentation">
        <defs>
          <linearGradient id="export-document-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgba(255,255,255,.98)" />
            <stop offset=".62" stopColor="rgba(244,248,255,.91)" />
            <stop offset="1" stopColor="rgba(225,235,250,.84)" />
          </linearGradient>
          <linearGradient id="export-document-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgba(255,255,255,.96)" />
            <stop offset=".5" stopColor="rgba(148,170,202,.42)" />
            <stop offset="1" stopColor="rgba(255,255,255,.7)" />
          </linearGradient>
          <filter id="export-document-shadow" x="-30%" y="-24%" width="160%" height="170%">
            <feDropShadow dx="0" dy="14" stdDeviation="13" floodColor="#5877a8" floodOpacity=".18" />
          </filter>
        </defs>
        <g filter="url(#export-document-shadow)">
          <path d="M27 8h95l41 41v157c0 6-5 11-11 11H27c-6 0-11-5-11-11V19c0-6 5-11 11-11Z" fill="url(#export-document-fill)" stroke="url(#export-document-edge)" strokeWidth="1.5" />
          <path d="M122 8v32c0 6 5 11 11 11h30" fill="rgba(224,235,250,.72)" stroke="rgba(146,168,198,.34)" strokeWidth="1.2" />
          <rect x="37" y="42" width="50" height="8" rx="4" fill="#1768f2" opacity=".88" />
          {[0, 1, 2, 3, 4].map((line) => (
            <motion.rect
              key={line}
              x="37"
              y={72 + line * 22}
              width={[96, 78, 103, 87, 62][line]}
              height="7"
              rx="3.5"
              fill={line === 0 ? "#8190a6" : "#aeb8c6"}
              opacity={line === 0 ? ".72" : ".62"}
              style={{ transformBox: "fill-box", transformOrigin: "0% 50%" }}
              initial={reducedMotion ? false : { scaleX: preparing ? 0.18 : 0.48, opacity: 0.25 }}
              animate={{ scaleX: building ? 1 : preparing ? 0.66 + line * 0.055 : 1, opacity: line === 0 ? 0.72 : 0.62 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.52, delay: 0.08 + line * 0.075, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </g>
        <g transform="translate(132 174)">
          <circle cx="20" cy="20" r="18" fill="rgba(245,249,255,.96)" stroke="rgba(123,145,176,.25)" />
          <motion.circle
            cx="20"
            cy="20"
            r="11"
            fill="none"
            stroke="#1768f2"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="44 26"
            animate={reducedMotion ? { rotate: 0 } : { rotate: 360 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 1.2, repeat: Infinity, ease: "linear" }}
            style={{ transformOrigin: "20px 20px" }}
          />
        </g>
      </svg>
    </motion.div>
  );
}

function WorkflowIllustration({ status, reducedMotion }) {
  const documentVisible = ["idle", "preparing", "processing"].includes(status);
  const building = status === "processing";
  return (
    <div className={`export-workflow-scene is-${status}`} aria-hidden="true">
      <motion.span
        className="export-workflow-halo"
        animate={reducedMotion ? { opacity: 0.55 } : { opacity: [0.42, 0.72, 0.42], scale: [0.96, 1.04, 0.96] }}
        transition={reducedMotion ? { duration: 0 } : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      />
      {building ? [0, 1, 2].map((index) => <KnowledgeCard key={index} index={index} active={building} reducedMotion={reducedMotion} />) : null}
      {documentVisible ? <DocumentObject key="document" status={status} reducedMotion={reducedMotion} /> : null}
      {status === "success" ? (
        <motion.div
          key="success"
          className="export-success-object"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.82 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reducedMotion ? { duration: 0.12 } : { type: "spring", stiffness: 330, damping: 26 }}
        >
          <Check animate animateOnHover size={96} aria-hidden="true" />
        </motion.div>
      ) : null}
      {status === "error" || status === "cancelled" ? (
        <motion.div
          key="failure"
          className="export-failure-object"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reducedMotion ? { duration: 0.12 } : { type: "spring", stiffness: 310, damping: 28 }}
        >
          <TriangleAlert animate animateOnHover size={88} aria-hidden="true" />
        </motion.div>
      ) : null}
    </div>
  );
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
}) {
  const reducedMotion = useReducedMotion();
  const demoStatus = useDemoStatus(mode === "demo", demoPlaying);
  const activeStatus = mode === "demo" ? demoStatus : status;
  const safeStatus = STATUS_COPY[activeStatus] ? activeStatus : "idle";
  const copy = STATUS_COPY[safeStatus];
  const numericProgress = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : null;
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
          {safeStatus === "success" && onDownload ? <button type="button" onClick={onDownload}>Télécharger</button> : null}
          {safeStatus === "success" && onContinue ? <button type="button" className="primary-workflow-action" onClick={onContinue}>Voir le reçu</button> : null}
          {(safeStatus === "error" || safeStatus === "cancelled") && onDismiss ? <button type="button" onClick={onDismiss}>Retour</button> : null}
          {(safeStatus === "error" || safeStatus === "cancelled") && onRetry ? <button type="button" className="primary-workflow-action" onClick={onRetry}><ReloadIcon /> Réessayer</button> : null}
        </div>
      ) : null}
    </section>
  );
}

export function ExportWorkflowPreview() {
  const [previewMode, setPreviewMode] = useState("demo");
  const [status, setStatus] = useState("preparing");
  const [progress, setProgress] = useState(null);
  const [format, setFormat] = useState("PDF");
  const [playing, setPlaying] = useState(true);
  const timersRef = useRef([]);

  const clearSimulation = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };

  useEffect(() => clearSimulation, []);

  const runSimulation = (kind) => {
    clearSimulation();
    setPreviewMode("live");
    setProgress(null);
    setStatus("preparing");
    const duration = kind === "slow" ? 6_400 : 1_700;
    timersRef.current.push(window.setTimeout(() => {
      setStatus("processing");
      setProgress(kind === "error" ? null : kind === "slow" ? 18 : 62);
    }, kind === "slow" ? 850 : 260));
    if (kind === "slow") {
      timersRef.current.push(window.setTimeout(() => setProgress(54), 2_800));
      timersRef.current.push(window.setTimeout(() => setProgress(82), 4_900));
    }
    timersRef.current.push(window.setTimeout(() => {
      setStatus(kind === "error" ? "error" : "success");
      setProgress(kind === "error" ? null : 100);
    }, duration));
  };

  const manualStates = useMemo(() => ["preparing", "processing", "success", "error"], []);

  return (
    <div className="export-workflow-preview" data-testid="export-workflow-preview">
      <header>
        <p className="eyebrow">Motion · Export workflow</p>
        <h1>Assembler une connaissance en document</h1>
        <p>Prévisualisation indépendante : aucune action ici ne lance un export réel.</p>
      </header>
      <div className="export-preview-stage">
        <ExportWorkflowAnimation
          mode={previewMode}
          status={status}
          progress={progress}
          cardCount={24}
          format={format}
          fileName={status === "success" ? `summariz-export.${format === "PDF" ? "pdf" : "zip"}` : ""}
          message={status === "error" ? "Le fichier n’a pas pu être assemblé. Les cartes restent intactes." : ""}
          demoPlaying={playing}
          onRetry={() => runSimulation("fast")}
          onContinue={() => setStatus("success")}
        />
      </div>
      <div className="export-preview-controls" aria-label="Contrôles de prévisualisation">
        <div>
          <button type="button" data-active={previewMode === "demo"} onClick={() => { clearSimulation(); setPreviewMode("demo"); setPlaying(true); }}>Boucle 7 s</button>
          <button type="button" onClick={() => runSimulation("fast")}>Export rapide</button>
          <button type="button" onClick={() => runSimulation("slow")}>Export lent</button>
          <button type="button" onClick={() => runSimulation("error")}>Échec</button>
        </div>
        <div>
          {manualStates.map((manualStatus) => (
            <button key={manualStatus} type="button" onClick={() => { clearSimulation(); setPreviewMode("live"); setStatus(manualStatus); setProgress(manualStatus === "processing" ? null : manualStatus === "success" ? 100 : null); }}>{STATUS_COPY[manualStatus].title}</button>
          ))}
        </div>
        <div>
          <label>Format <select value={format} onChange={(event) => setFormat(event.target.value)}><option>PDF</option><option>ZIP</option><option>Markdown</option></select></label>
          {previewMode === "demo" ? <button type="button" onClick={() => setPlaying((current) => !current)}>{playing ? "Mettre en pause" : "Reprendre"}</button> : null}
        </div>
      </div>
    </div>
  );
}

