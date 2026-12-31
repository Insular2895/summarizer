import { ExternalLinkIcon } from "@radix-ui/react-icons";
import { CrossCircledIcon, ExclamationTriangleIcon, InfoCircledIcon, LockClosedIcon } from "@radix-ui/react-icons";
import { useCallback, useEffect, useState } from "react";
import { SiGooglegemini } from "react-icons/si";
import { ApiKeyField } from "./ApiKeyField.tsx";

export function ApiKeySettingsDialog({ reason, configured, onConfigured, videoAnalysisMode, onVideoAnalysisModeChange, onClose }) {
  const [saveState, setSaveState] = useState({ status: "idle", message: "" });
  const [securityInfo, setSecurityInfo] = useState({ storage: "unknown", legacyEnvironment: false });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/api-keys", { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => {
        if (cancelled || !payload) return;
        onConfigured(payload.configured);
        setSecurityInfo({
          storage: payload.storage || "unknown",
          legacyEnvironment: Boolean(payload.legacyEnvironment),
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [onConfigured]);

  const intro = reason === "first-use"
    ? "Transcript utilise Gemini dans cette version. Colle une clé Google AI Studio : elle sera chiffrée et synchronisée automatiquement."
    : reason === "quota"
      ? "Le quota Gemini courant est atteint. Colle une clé issue d'un autre projet Google : le job en pause reprendra automatiquement."
      : "Gemini est actif aujourd'hui. Le moteur Transcript est aussi compatible avec OpenAI (GPT) et Anthropic (Claude) ; ces choix apparaîtront ici lorsque leurs connecteurs Web seront activés.";

  const syncKey = useCallback(async (name, value) => {
    setSaveState({ status: "saving", message: "Synchronisation sécurisée…" });
    try {
      const response = await fetch("/api/settings/api-keys", {
        method: value === null ? "DELETE" : "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(value === null ? { name } : { keys: { [name]: value } }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Synchronisation impossible.");
      onConfigured({
        geminiSummary: Boolean(payload.configured?.geminiSummary),
        geminiSummaryBackup: Boolean(payload.configured?.geminiSummaryBackup),
        geminiDeepDive: Boolean(payload.configured?.geminiDeepDive),
      });
      setSecurityInfo({
        storage: payload.storage || securityInfo.storage,
        legacyEnvironment: Boolean(payload.legacyEnvironment),
      });
      setSaveState({ status: "success", message: value === null ? "Clé retirée du coffre." : "Clé synchronisée dans le coffre." });
      return payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Synchronisation impossible.";
      setSaveState({ status: "error", message });
      throw new Error(message);
    }
  }, [onConfigured, securityInfo.storage]);

  const migrateLegacyKeys = async () => {
    setSaveState({ status: "saving", message: "Migration vers le coffre sécurisé…" });
    try {
      const response = await fetch("/api/settings/api-keys/migrate", {
        method: "POST",
        headers: { accept: "application/json" },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Migration impossible.");
      onConfigured(payload.configured);
      setSecurityInfo({
        storage: payload.storage || "unknown",
        legacyEnvironment: Boolean(payload.legacyEnvironment),
      });
      setSaveState({ status: "success", message: payload.migrated ? "Clés déplacées dans le Trousseau macOS." : "Aucune ancienne clé à migrer." });
    } catch (error) {
      setSaveState({ status: "error", message: error instanceof Error ? error.message : "Migration impossible." });
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation" onClick={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="detail-dialog api-key-dialog" role="dialog" aria-modal="true" aria-labelledby="api-key-title">
        <header>
          <div><p className="eyebrow">Paramètres</p><h2 id="api-key-title">Clés API</h2><p className="dialog-intro">{intro}</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Fermer"><CrossCircledIcon width="23" height="23" /></button>
        </header>

        <div className="free-key-callout">
          <span className="provider-mark"><SiGooglegemini className="gemini-provider-logo" aria-hidden="true" /></span>
          <div><strong>Gemini est le fournisseur actif</strong><p>Google fournit des clés gratuites via AI Studio, avec un quota propre à chaque projet.</p></div>
          <a href="https://ai.google.dev/gemini-api/docs/api-key" target="_blank" rel="noreferrer">Créer une clé <ExternalLinkIcon aria-hidden="true" /></a>
        </div>

        <div className="api-key-form">
          <div className="video-analysis-setting">
            <label htmlFor="video-analysis-mode">Analyse visuelle</label>
            <select id="video-analysis-mode" value={videoAnalysisMode} onChange={(event) => onVideoAnalysisModeChange(event.target.value)}>
              <option value="auto">Automatique</option>
              <option value="always">Toujours activée</option>
              <option value="off">Désactivée</option>
            </select>
            <p>Utilise la clé Résumés d’un projet Gemini gratuit confirmé dans la configuration locale.</p>
          </div>
          {securityInfo.legacyEnvironment ? (
            <div className="legacy-key-warning" role="status">
              <ExclamationTriangleIcon aria-hidden="true" />
              <div><strong>Ancienne clé détectée en clair</strong><p>Déplace-la dans le Trousseau macOS, puis retire-la automatiquement du fichier `.env`.</p></div>
              <button type="button" onClick={() => void migrateLegacyKeys()} disabled={saveState.status === "saving"}>Sécuriser maintenant</button>
            </div>
          ) : null}
          <ApiKeyField
            name="geminiSummary"
            id="gemini-summary-key"
            label="Résumés vidéo"
            description="Utilisée pour produire les résumés des vidéos et playlists."
            configured={configured.geminiSummary}
            onSync={syncKey}
          />
          <ApiKeyField
            name="geminiDeepDive"
            id="gemini-deep-dive-key"
            label="Approfondissements"
            description="Utilisée pour les questions posées depuis un passage sélectionné."
            configured={configured.geminiDeepDive}
            onSync={syncKey}
          />
          <ApiKeyField
            name="geminiSummaryBackup"
            id="gemini-summary-backup-key"
            label="Clé de secours · résumés"
            description="Essayée automatiquement si la clé principale atteint son quota. Le job reprend aussi après son renouvellement."
            configured={configured.geminiSummaryBackup}
            onSync={syncKey}
          />

          <div className="two-key-advice">
            <InfoCircledIcon aria-hidden="true" />
            <p><strong>Astuce quota :</strong> crée deux projets Google AI Studio distincts si tu veux séparer Résumés et Approfondissements. Deux clés du même projet partagent généralement le même quota.</p>
          </div>
          <div className="key-security-note"><LockClosedIcon aria-hidden="true" /><span>{securityInfo.storage === "macos-keychain" ? "Sur ce Mac, les clés sont chiffrées dans le Trousseau macOS." : "Les clés sont confiées au coffre de secrets du serveur."} Leur valeur n'est jamais renvoyée au navigateur, affichée dans les paramètres ou écrite dans les logs.</span></div>

          {saveState.status === "error" ? <p className="key-save-feedback error" role="alert">{saveState.message}</p> : null}
        </div>
      </section>
    </div>
  );
}
