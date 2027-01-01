import type { ApiKeyFlags } from "../session/session.types.ts";
import { CheckIcon, LockClosedIcon, ReloadIcon } from "../../components/icons.tsx";
import { useCallback, useEffect, useRef, useState } from "react";
import text from "./content/fr.json";

export const MASKED_API_KEY = "••••••••••••";

export function isValidApiKeyDraft(value: string) {
  return value.length >= 20 && value.length <= 512 && !/\s/.test(value);
}

interface ApiKeyFieldProps {
  name: keyof ApiKeyFlags;
  id: string;
  label: string;
  description: string;
  configured: boolean;
  onSync: (name: keyof ApiKeyFlags, value: string | null) => Promise<unknown>;
}

export function ApiKeyField({ name, id, label, description, configured, onSync }: ApiKeyFieldProps) {
  const [draft, setDraft] = useState(configured ? MASKED_API_KEY : "");
  const [dirty, setDirty] = useState(false);
  const [syncState, setSyncState] = useState(configured ? "saved" : "empty");
  const inFlightValue = useRef<string | null>(null);

  useEffect(() => {
    if (dirty || inFlightValue.current !== null) return;
    setDraft(configured ? MASKED_API_KEY : "");
    setSyncState(configured ? "saved" : "empty");
  }, [configured, dirty]);

  const commitDraft = useCallback(async (candidate: string) => {
    const normalized = candidate.trim();
    if (normalized === MASKED_API_KEY || inFlightValue.current === normalized) return;
    if (normalized && !isValidApiKeyDraft(normalized)) {
      setSyncState("incomplete");
      return;
    }
    inFlightValue.current = normalized;
    setSyncState("saving");
    try {
      await onSync(name, normalized || null);
      setDraft(normalized ? MASKED_API_KEY : "");
      setDirty(false);
      setSyncState(normalized ? "saved" : "empty");
    } catch {
      setSyncState("error");
    } finally {
      if (inFlightValue.current === normalized) inFlightValue.current = null;
    }
  }, [name, onSync]);

  useEffect(() => {
    if (!dirty) return undefined;
    const normalized = draft.trim();
    if (normalized && normalized !== MASKED_API_KEY && !isValidApiKeyDraft(normalized)) {
      setSyncState("incomplete");
      return undefined;
    }
    setSyncState("pending");
    const timer = window.setTimeout(() => void commitDraft(draft), 700);
    return () => window.clearTimeout(timer);
  }, [commitDraft, dirty, draft]);

  const statusLabel = {
    empty: "Ajoute une clé",
    incomplete: "Saisie en cours",
    pending: "Synchronisation…",
    saving: "Synchronisation…",
    saved: "Synchronisée",
    error: "À vérifier",
  }[syncState];

  return (
    <section className="api-key-field">
      <div className="api-key-field-heading">
        <label htmlFor={id}>{label}</label>
        <p>{description}</p>
      </div>
      <div className="secret-input-wrap" data-sync-state={syncState}>
        <LockClosedIcon aria-hidden="true" />
        <input
          id={id}
          type="password"
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setDirty(true); }}
          onFocus={(event) => { if (!dirty && configured) event.currentTarget.select(); }}
          onBlur={() => { if (dirty) void commitDraft(draft); }}
          placeholder={text.collerLaCleApi}
          aria-describedby={`${id}-sync`}
          autoComplete="off"
          spellCheck="false"
        />
        <span className="api-key-sync-state" id={`${id}-sync`} data-state={syncState}>
          {syncState === "saved" ? <CheckIcon aria-hidden="true" /> : syncState === "saving" || syncState === "pending" ? <ReloadIcon aria-hidden="true" /> : null}
          {statusLabel}
        </span>
      </div>
      <small className="api-key-field-help">Colle une nouvelle clé pour la remplacer ; efface le champ pour la retirer. Aucun bouton Enregistrer n'est nécessaire.</small>
    </section>
  );
}
