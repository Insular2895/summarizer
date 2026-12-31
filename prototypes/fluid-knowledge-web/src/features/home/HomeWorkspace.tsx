import { CheckIcon, ExclamationTriangleIcon, MagnifyingGlassIcon, ReloadIcon, UploadIcon } from "@radix-ui/react-icons";
import { useState } from "react";
import { ANALYSIS_DISABLED } from "../../app/config.ts";
import { HomePreview } from "./HomePreview.tsx";

export function HomeWorkspace({
  sourceUrl, onSourceChange, sourceState, sourceJob, sourceError,
  onSubmit, onReview, onOpenApiKeys, importAvailable,
}) {
  const [fieldError, setFieldError] = useState("");
  const readyCount = sourceJob?.cards?.length || 0;
  const total = sourceJob?.total || 0;
  const completed = sourceJob?.status === "completed";
  const singleVideo = sourceJob?.kind === "video_file" || sourceJob?.kind === "youtube_video";
  const batchLabel = sourceJob?.currentBatch && sourceJob?.totalBatches
    ? ` Lot ${sourceJob.currentBatch}/${sourceJob.totalBatches} · vidéos ${sourceJob.batchStart}–${sourceJob.batchEnd}.`
    : "";
  const errorMessage = fieldError || (sourceState === "error" ? sourceError : "");

  function handleSubmit(event) {
    event.preventDefault();
    if (ANALYSIS_DISABLED || sourceState === "processing") return;
    const field = event.currentTarget.elements.namedItem("source-url");
    if (field.validity.valueMissing || field.validity.typeMismatch) {
      setFieldError(field.validity.valueMissing
        ? "Colle un lien YouTube pour lancer l’analyse."
        : "Saisis une adresse complète, par exemple https://www.youtube.com/…");
      field.focus();
      return;
    }
    setFieldError("");
    void onSubmit(sourceUrl.trim());
  }

  function handleImport(event) {
    event.preventDefault();
    if (sourceState === "processing") return;
    const files = new FormData(event.currentTarget);
    if (!files.get("transcript")?.size) files.delete("transcript");
    setFieldError("");
    void onSubmit(files);
  }

  return (
    <div className="home-page" data-testid="home-page">
      <section className="home-intro" aria-labelledby="home-title">
        <h1 id="home-title">Résume une vidéo ou une playlist YouTube</h1>
        <p>Retrouve le résumé, les points clés et les actions possibles dans une fiche.</p>

        <form className="source-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="source-url">URL YouTube</label>
          <div className="source-controls">
            <div className="source-input-wrap">
              <MagnifyingGlassIcon width="20" height="20" aria-hidden="true" />
              <input
                id="source-url"
                name="source-url"
                type="url"
                inputMode="url"
                autoComplete="url"
                required
                value={sourceUrl}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={ANALYSIS_DISABLED ? "source-availability" : errorMessage ? "source-error" : undefined}
                onChange={(event) => {
                  setFieldError("");
                  onSourceChange(event.target.value);
                }}
                placeholder="Colle ton lien YouTube"
              />
            </div>
            <button className="source-submit" type="submit" disabled={ANALYSIS_DISABLED || sourceState === "processing"} aria-busy={sourceState === "processing" || undefined}>
              {sourceState === "processing" ? "Analyse en cours…" : "Analyser"}
            </button>
          </div>
          {ANALYSIS_DISABLED ? <p className="source-availability" id="source-availability">L’analyse se lance depuis l’app sur ton Mac.</p> : null}
          {errorMessage ? (
            <p className="form-error" id="source-error" role="alert">
              <ExclamationTriangleIcon aria-hidden="true" />
              {errorMessage}
            </p>
          ) : null}
          {sourceState === "processing" ? (
            sourceJob?.id ? (
              <div className="ready-state processing-state">
                <ReloadIcon aria-hidden="true" />
                <div role="status">
                  <strong>{sourceJob.visualProcessing ? "Analyse visuelle en cours" : "Préparation de la première fiche"}</strong>
                  <span>{total ? `${total} vidéo${total > 1 ? "s" : ""} détectée${total > 1 ? "s" : ""}.${batchLabel}` : "Détection de la source…"}</span>
                </div>
                <button type="button" onClick={onReview}>Ouvrir Review</button>
              </div>
            ) : <p className="form-status" role="status">Détection de la source…</p>
          ) : null}
          {sourceState === "ready" ? (
            <div className="ready-state">
              <CheckIcon aria-hidden="true" />
              <div role="status">
                <strong>{completed ? singleVideo ? "Fiche prête" : "Playlist prête" : "Premières cartes prêtes"}</strong>
                <span>
                  {readyCount} résumé{readyCount > 1 ? "s" : ""} disponible{readyCount > 1 ? "s" : ""}
                  {total ? ` sur ${total}` : ""}.{completed ? "" : " Le reste continue automatiquement."}
                </span>
              </div>
              <button type="button" onClick={onReview}>Ouvrir Review</button>
            </div>
          ) : null}
          {sourceState === "paused" ? (
            <div className="ready-state quota-ready-state">
              <ExclamationTriangleIcon aria-hidden="true" />
              <div>
                <strong>Traitement en pause</strong>
                <span>
                  {readyCount} carte{readyCount > 1 ? "s" : ""} reste{readyCount > 1 ? "nt" : ""}
                  {" "}lisible{readyCount > 1 ? "s" : ""}. Une reprise automatique est programmée.
                </span>
              </div>
              <div className="ready-actions">
                {readyCount ? <button type="button" onClick={onReview}>Lire les cartes</button> : null}
                <button type="button" onClick={onOpenApiKeys}>Clé de secours</button>
              </div>
            </div>
          ) : null}
        </form>
        {importAvailable ? (
          <details className="source-import">
            <summary><UploadIcon aria-hidden="true" /> Importer une vidéo</summary>
            <form className="source-import-form" onSubmit={handleImport}>
              <label htmlFor="video-import">Fichier vidéo <span>64 Mio maximum</span></label>
              <input id="video-import" name="video" type="file" accept=".mp4,.mov,.m4v,.webm,.mkv" required />
              <label htmlFor="video-transcript">Transcription <span>SRT, VTT ou TXT</span></label>
              <input id="video-transcript" name="transcript" type="file" accept=".srt,.vtt,.txt" />
              <button className="primary-dialog-action" type="submit" disabled={sourceState === "processing"}>Analyser le fichier</button>
            </form>
          </details>
        ) : null}
      </section>

      <HomePreview />
    </div>
  );
}
