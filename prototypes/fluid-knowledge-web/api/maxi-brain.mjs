import { controlPlaneConfig, fetchControlPlane } from "../server/control-plane.mjs";
import { hasSiteSession, siteAuthConfig } from "../server/site-session.mjs";

const MAX_REVIEW_BYTES = 1_800_000;
const EXPORT_STATES = {
  NOT_STARTED: "idle", REQUESTED: "queued", EXPORTING: "sending",
  EXPORTED: "delivered", CLEANED: "delivered", FAILED: "failed",
};

export default {
  fetch: (request) => handleMaxiBrain(request, process.env),
};

export async function handleMaxiBrain(request, env) {
  const site = siteAuthConfig(env);
  if (!site || !hasSiteSession(request, site)) {
    return json({ code: "SIGN_IN_REQUIRED", error: "Connecte-toi à Summariz." }, 401);
  }
  const controlPlane = controlPlaneConfig(env);
  if (env.SUMMARIZ_MAXI_BRAIN_EXPORT !== "1" || !controlPlane) {
    return json({ code: "MAXI_BRAIN_UNAVAILABLE", error: "La destination Maxi Brain est indisponible." }, 404);
  }

  const url = new URL(request.url);
  const job = url.searchParams.get("job") ?? "";
  if (!/^job_[a-f0-9]{24}$/.test(job)) return json({ error: "Traitement introuvable." }, 404);
  const path = `/api/jobs/${job}/finalize`;
  if (request.method === "GET") return requestExport(controlPlane, path);
  if (request.method !== "POST") {
    return json({ error: "Méthode non autorisée." }, 405, { allow: "GET, POST" });
  }
  if (request.headers.get("origin") !== url.origin) return json({ error: "Origine refusée." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: "Format de requête invalide." }, 415);
  }
  if (Number(request.headers.get("content-length")) > MAX_REVIEW_BYTES) return oversized();
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_REVIEW_BYTES) return oversized();
  try {
    if (!Array.isArray(JSON.parse(body)?.review)) throw new Error("invalid_review");
  } catch {
    return json({ error: "La sélection à envoyer est invalide." }, 400);
  }
  return requestExport(controlPlane, path, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": `maxi-brain-${job}` },
    body,
  });
}

async function requestExport(controlPlane, path, options) {
  try {
    const response = await fetchControlPlane(controlPlane, path, options);
    const payload = await response.json();
    if (response.ok) {
      const state = EXPORT_STATES[(payload.job ?? payload).finalize_state];
      if (state) return json({ state }, response.status);
    }
    if (response.status === 503 && payload.error?.diagnostic_code === "DATABASE_DAILY_QUOTA") {
      const retryAfter = response.headers.get("retry-after");
      return json({
        code: "DATABASE_DAILY_QUOTA",
        error: "Quota Cloudflare atteint. Tes choix et notes restent dans ce navigateur. Réessaie après minuit UTC.",
      }, 503, retryAfter ? { "retry-after": retryAfter } : undefined);
    }
    if ([400, 404, 409, 413].includes(response.status)) {
      return json({ error: payload.error.message, code: payload.error.diagnostic_code }, response.status);
    }
  } catch {
    // Keep the private action retryable when the control plane is offline.
  }
  return json({ error: "L’envoi vers Maxi Brain est indisponible." }, 503);
}

function oversized() {
  return json({ error: "Les notes de la playlist dépassent la taille d’un envoi." }, 413);
}

function json(payload, status, headers) {
  return Response.json(payload, { status, headers: { "cache-control": "no-store", ...headers } });
}
