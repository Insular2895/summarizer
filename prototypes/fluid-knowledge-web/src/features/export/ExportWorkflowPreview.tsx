import type { ExportStatus } from "./export.types.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import text from "./content/fr.json";
import { ExportWorkflowAnimation } from "./ExportWorkflowAnimation.tsx";
import { STATUS_COPY } from "./exportStatusCopy.ts";

export function ExportWorkflowPreview() {
  const [previewMode, setPreviewMode] = useState<"live" | "demo">("demo");
  const [status, setStatus] = useState<ExportStatus>("preparing");
  const [progress, setProgress] = useState<number | null>(null);
  const [format, setFormat] = useState("PDF");
  const [playing, setPlaying] = useState(true);
  const timersRef = useRef<number[]>([]);

  const clearSimulation = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };

  useEffect(() => clearSimulation, []);

  const runSimulation = (kind: string) => {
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

  const manualStates = useMemo<ExportStatus[]>(() => ["preparing", "processing", "success", "error"], []);

  return (
    <div className="export-workflow-preview" data-testid="export-workflow-preview">
      <header>
        <p className="eyebrow">{text.motionExportWorkflow}</p>
        <h1>{text.assemblerUneConnaissanceEnDocument}</h1>
        <p>{text.previsualisationIndependanteAucuneActionIci}</p>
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
      <div className="export-preview-controls" aria-label={text.controlesDePrevisualisation}>
        <div>
          <button type="button" data-active={previewMode === "demo"} onClick={() => { clearSimulation(); setPreviewMode("demo"); setPlaying(true); }}>{text.boucle}</button>
          <button type="button" onClick={() => runSimulation("fast")}>{text.exportRapide}</button>
          <button type="button" onClick={() => runSimulation("slow")}>{text.exportLent}</button>
          <button type="button" onClick={() => runSimulation("error")}>{text.echec}</button>
        </div>
        <div>
          {manualStates.map((manualStatus) => (
            <button key={manualStatus} type="button" onClick={() => { clearSimulation(); setPreviewMode("live"); setStatus(manualStatus); setProgress(manualStatus === "processing" ? null : manualStatus === "success" ? 100 : null); }}>{STATUS_COPY[manualStatus]?.title}</button>
          ))}
        </div>
        <div>
          <label>Format <select value={format} onChange={(event) => setFormat(event.target.value)}><option>PDF</option><option>ZIP</option><option>{text.markdown}</option></select></label>
          {previewMode === "demo" ? <button type="button" onClick={() => setPlaying((current) => !current)}>{playing ? "Mettre en pause" : "Reprendre"}</button> : null}
        </div>
      </div>
    </div>
  );
}
