import type { ExportStatus } from "../export/export.types.ts";
import { useEffect, useRef, useState } from "react";
import { ChevronRightIcon } from "../../components/icons.tsx";
import { Check } from "../../components/animate-ui/icons/check.tsx";
import { Upload } from "../../components/animate-ui/icons/upload.tsx";
import { getRemoteMaxiBrainExport, sendRemoteMaxiBrainExport } from "../../remote-analysis.js";
import text from "./content/fr.json";

const LABELS = {
  idle: "Envoyer vers Maxi Brain",
  queued: "En attente du Mac",
  sending: "Envoi vers Maxi Brain…",
  delivered: "Reçu dans Maxi Brain",
  failed: "Réessayer l’envoi vers Maxi Brain",
};

function isPending(state: string | null) {
  return state === "queued" || state === "sending";
}

interface RemoteMaxiBrainActionProps {
  jobId: string;
  getReview: () => unknown;
  onDelivered?: () => void;
  onWorkflowChange?: (change: { status: ExportStatus;
  message: string;
  retry?: (() => void) | null }) => void;
}

export function RemoteMaxiBrainAction({ jobId, getReview, onDelivered, onWorkflowChange }: RemoteMaxiBrainActionProps) {
  const [state, setState] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const initiated = useRef(false);
  const pending = isPending(state);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    async function refresh() {
      try {
        const result = await getRemoteMaxiBrainExport(jobId, controller.signal);
        if (controller.signal.aborted) return;
        setState(result.state);
        if (initiated.current && isPending(result.state)) {
          onWorkflowChange?.({
            status: "processing",
            message: result.state === "queued" ? "En attente de l’agent Maxi Brain…" : "Dépôt dans Maxi Brain…",
          });
        } else if (initiated.current && result.state === "failed") {
          onWorkflowChange?.({
            status: "error",
            message: "L’inbox Maxi Brain n’a pas confirmé le dépôt.",
            retry: () => void send(),
          });
        }
        if (isPending(result.state)) timer = window.setTimeout(refresh, 4_000);
      } catch (caught) {
        const failure = caught as Error & { code?: string; status?: number };
        if (!controller.signal.aborted && failure.status !== 404 && failure.status !== 401) {
          timer = window.setTimeout(refresh, 4_000);
        }
      }
    }
    void refresh();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [jobId, pending]);

  useEffect(() => {
    if (state !== "delivered" || !initiated.current) return;
    initiated.current = false;
    onDelivered?.();
  }, [onDelivered, state]);

  async function send() {
    if (submitting || pending) return;
    setSubmitting(true);
    setError("");
    initiated.current = true;
    onWorkflowChange?.({ status: "preparing", message: "Préparation des fiches et des notes…" });
    try {
      const result = await sendRemoteMaxiBrainExport(jobId, getReview());
      setState(result.state);
      if (isPending(result.state)) {
        onWorkflowChange?.({
          status: "processing",
          message: result.state === "queued" ? "En attente de l’agent Maxi Brain…" : "Dépôt dans Maxi Brain…",
        });
      } else if (result.state === "failed") {
        onWorkflowChange?.({
          status: "error",
          message: "L’inbox Maxi Brain n’a pas confirmé le dépôt.",
          retry: () => void send(),
        });
      }
    } catch (caught) {
        const failure = caught as Error & { code?: string; status?: number };
      initiated.current = false;
      setError(failure.message);
      onWorkflowChange?.({
        status: "error",
        message: failure.message || "L’envoi vers Maxi Brain a échoué.",
        retry: () => void send(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!state) return null;
  const done = state === "delivered";
  const label = submitting ? "Préparation de l’envoi…" : LABELS[state];
  const feedback = error || (state === "failed" ? "L’inbox n’a pas confirmé le dépôt." : "");

  return (
    <div className="maxi-brain-action">
      <button
        className="export-option owner-export"
        type="button"
        aria-label={label}
        disabled={submitting || pending || done}
        onClick={() => void send()}
      >
        <span className="export-icon maxi-brain-line-icon">
          {done
            ? <Check animate animateOnHover size={30} aria-hidden="true" />
            : <Upload animate={submitting || pending} animateOnHover size={32} aria-hidden="true" />}
        </span>
        <span><strong>{label}</strong><small>{text.fichesGardeesEtNotes}</small></span>
        {!done && !pending ? <ChevronRightIcon aria-hidden="true" /> : null}
      </button>
      <span className="sr-only" role="status">{label}</span>
      {feedback ? <p className="export-feedback error" role="status">{feedback}</p> : null}
    </div>
  );
}
