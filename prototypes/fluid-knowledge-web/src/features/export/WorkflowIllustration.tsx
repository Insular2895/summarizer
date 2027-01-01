import type { ExportStatus } from "./export.types.ts";
import { motion } from "motion/react";
import { Check } from "../../components/animate-ui/icons/check.tsx";
import { TriangleAlert } from "../../components/animate-ui/icons/triangle-alert.tsx";
import { illustration } from "../../tokens/exportIllustration.ts";

interface KnowledgeCardProps {
  index: number;
  active: boolean;
  reducedMotion: boolean | null;
}

function KnowledgeCard({ index, active, reducedMotion }: KnowledgeCardProps) {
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
            <stop offset="0" stopColor={illustration.highlight} />
            <stop offset="1" stopColor={illustration.cardEnd} />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="114" height="74" rx="10" fill={`url(#card-fill-${index})`} stroke={illustration.cardStroke} />
        <rect x="12" y="14" width="28" height="25" rx="6" fill={index === 1 ? illustration.thumbActive : illustration.thumb} />
        <path d={index === 1 ? "M15 34l7-7 6 5 5-7 5 9" : "M16 33l6-6 5 4 5-8 6 10"} fill="none" stroke={index === 1 ? illustration.accent : illustration.chartMuted} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="48" y="16" width="52" height="5" rx="2.5" fill={illustration.cardTitle} opacity=".7" />
        <rect x="48" y="28" width="43" height="4" rx="2" fill={illustration.cardSubtitle} />
        <rect x="12" y="50" width="88" height="4" rx="2" fill={illustration.cardText} />
        <rect x="12" y="60" width="66" height="4" rx="2" fill={illustration.cardTextLight} />
      </svg>
    </motion.div>
  );
}

interface DocumentObjectProps {
  status: ExportStatus;
  reducedMotion: boolean | null;
}

function DocumentObject({ status, reducedMotion }: DocumentObjectProps) {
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
            <stop offset="0" stopColor={illustration.paperStart} />
            <stop offset=".62" stopColor={illustration.paperMiddle} />
            <stop offset="1" stopColor={illustration.paperEnd} />
          </linearGradient>
          <linearGradient id="export-document-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={illustration.highlight} />
            <stop offset=".5" stopColor={illustration.edgeMiddle} />
            <stop offset="1" stopColor={illustration.edgeEnd} />
          </linearGradient>
          <filter id="export-document-shadow" x="-30%" y="-24%" width="160%" height="170%">
            <feDropShadow dx="0" dy="14" stdDeviation="13" floodColor={illustration.dropShadow} floodOpacity=".18" />
          </filter>
        </defs>
        <g filter="url(#export-document-shadow)">
          <path d="M27 8h95l41 41v157c0 6-5 11-11 11H27c-6 0-11-5-11-11V19c0-6 5-11 11-11Z" fill="url(#export-document-fill)" stroke="url(#export-document-edge)" strokeWidth="1.5" />
          <path d="M122 8v32c0 6 5 11 11 11h30" fill={illustration.fold} stroke={illustration.foldStroke} strokeWidth="1.2" />
          <rect x="37" y="42" width="50" height="8" rx="4" fill={illustration.accent} opacity=".88" />
          {[0, 1, 2, 3, 4].map((line) => (
            <motion.rect
              key={line}
              x="37"
              y={72 + line * 22}
              width={[96, 78, 103, 87, 62][line]}
              height="7"
              rx="3.5"
              fill={line === 0 ? illustration.titleLine : illustration.bodyLine}
              opacity={line === 0 ? ".72" : ".62"}
              style={{ transformBox: "fill-box", transformOrigin: "0% 50%" }}
              initial={reducedMotion ? false : { scaleX: preparing ? 0.18 : 0.48, opacity: 0.25 }}
              animate={{ scaleX: building ? 1 : preparing ? 0.66 + line * 0.055 : 1, opacity: line === 0 ? 0.72 : 0.62 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.52, delay: 0.08 + line * 0.075, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
        </g>
        <g transform="translate(132 174)">
          <circle cx="20" cy="20" r="18" fill={illustration.seal} stroke={illustration.sealStroke} />
          <motion.circle
            cx="20"
            cy="20"
            r="11"
            fill="none"
            stroke={illustration.accent}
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

interface WorkflowIllustrationProps {
  status: ExportStatus;
  reducedMotion: boolean | null;
}

export function WorkflowIllustration({ status, reducedMotion }: WorkflowIllustrationProps) {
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
