import { ExclamationTriangleIcon, ReloadIcon } from "@radix-ui/react-icons";
import { ReviewHeading } from "./ReviewHeading.tsx";
import { REVIEW_LAYOUT_VARIANT } from "./layoutVariant.ts";

export function WaitingWorkspace({ playlist, readyCount, decidedCount, sourceError, onHome, onOpenApiKeys, onReadCards }) {
  if (!readyCount && (playlist.jobStatus === "queued" || playlist.jobStatus === "running")) {
    return (
      <div className="review-page" data-testid="waiting-page" data-review-layout={REVIEW_LAYOUT_VARIANT}>
        <ReviewHeading playlist={playlist} />
        <section className="desktop-review-card review-preparation" aria-label="Analyse de la playlist">
          <ReloadIcon width="28" height="28" aria-hidden="true" />
          <p role="status">{playlist.visualProcessing ? "Analyse visuelle en cours" : "Préparation de la première fiche"}</p>
          <span>L’analyse continue en arrière-plan.</span>
        </section>
      </div>
    );
  }

  const paused = playlist.jobStatus === "paused_quota";
  const empty = !readyCount && (playlist.jobStatus === "failed" || playlist.jobStatus === "completed");

  return (
    <div className="completion-page waiting-page" data-testid="waiting-page">
      <section className="completion-card waiting-card">
        <span className={`completion-mark ${paused ? "warning-mark" : ""}`}>{paused ? <ExclamationTriangleIcon width="28" height="28" aria-hidden="true" /> : <ReloadIcon width="28" height="28" aria-hidden="true" />}</span>
        <p className="eyebrow">{paused ? "Quota API atteint" : playlist.name}</p>
        {empty ? (
          <>
            <h1>Aucune fiche disponible</h1>
            <p>{sourceError || "L’analyse n’a produit aucune fiche pour cette playlist."}</p>
          </>
        ) : (
          <>
            <h1>{paused ? "Analyse en pause" : "Les prochaines cartes arrivent"}</h1>
            <p>{readyCount ? `${decidedCount} carte${decidedCount > 1 ? "s" : ""} déjà enregistrée${decidedCount > 1 ? "s" : ""}. ` : ""}{paused ? "La préparation reprend quand la clé redevient utilisable ou après l’ajout d’une clé de secours." : "Tu peux quitter cet écran, l’analyse continue en arrière-plan."}</p>
          </>
        )}
        <div className="dialog-actions">{readyCount ? <button type="button" onClick={onReadCards}>Relire les cartes</button> : <button type="button" onClick={onHome}>Nouvelle source</button>}{paused ? <button className="primary-dialog-action" type="button" onClick={onOpenApiKeys}>Ajouter une clé de secours</button> : null}</div>
      </section>
    </div>
  );
}
