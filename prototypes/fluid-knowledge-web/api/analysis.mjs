import { controlPlaneConfig, fetchControlPlane } from "../server/control-plane.mjs";
import { hasSiteSession, siteAuthConfig } from "../server/site-session.mjs";
import { summaryCardFields } from "../src/summary-card.mjs";

const MAX_BODY_BYTES = 8_192;

export default {
  fetch: (request) => handleAnalysis(request, process.env),
};

export async function handleAnalysis(request, env) {
  const auth = siteAuthConfig(env);
  const controlPlane = controlPlaneConfig(env);
  if (!auth || !controlPlane) {
    return error(503, "UNAVAILABLE", "Le serveur d’analyse est indisponible.");
  }
  if (!hasSiteSession(request, auth)) return error(401, "SIGN_IN_REQUIRED", "Connecte-toi à Summariz.");

  const url = new URL(request.url);

  if (request.method === "GET") {
    const jobId = url.searchParams.get("job") ?? "latest";
    if (!/^(?:latest|job_[a-f0-9]{24})$/.test(jobId)) {
      return error(400, "INVALID_JOB", "Identifiant de traitement invalide.");
    }
    return requestJob(controlPlane, `/api/jobs/${jobId}`);
  }

  if (request.method !== "POST") {
    return json({ error: "Méthode non autorisée." }, 405, { allow: "GET, POST" });
  }
  if (request.headers.get("origin") !== url.origin) {
    return error(403, "INVALID_ORIGIN", "Origine non autorisée.");
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return error(415, "INVALID_CONTENT_TYPE", "Type de requête invalide.");
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return error(413, "TOO_LARGE", "Requête trop longue.");
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return error(400, "INVALID_INPUT", "Requête invalide.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return error(400, "INVALID_INPUT", "Requête invalide.");
  }
  const sourceUrl = typeof body.url === "string" ? body.url.trim() : "";
  const creatorName = typeof body.creatorName === "string" ? body.creatorName.trim() : "";
  const idempotencyKey = request.headers.get("idempotency-key") ?? "";
  if (!sourceUrl || sourceUrl.length > 2_048 || creatorName.length > 120 || !/^[a-z0-9-]{8,200}$/i.test(idempotencyKey)) {
    return error(400, "INVALID_INPUT", "Saisis un lien YouTube valide.");
  }
  return requestJob(controlPlane, "/api/sources", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify({ url: sourceUrl, creator_name: creatorName || null }),
  });
}

async function requestJob(controlPlane, path, options) {
  try {
    const response = await fetchControlPlane(controlPlane, path, options);
    const payload = await response.json();
    if (!response.ok) {
      if ([400, 404, 409, 422].includes(response.status)) {
        return error(response.status, payload.error.diagnostic_code, payload.error.message);
      }
      return error(503, "UNAVAILABLE", "Le serveur d’analyse est indisponible.");
    }
    return json(payload ? analysisJob(payload) : null, response.status);
  } catch {
    return error(503, "UNAVAILABLE", "Le serveur d’analyse est indisponible.");
  }
}

function analysisJob({ job, source, videos = [] }) {
  const isFinalizing = job.finalize_state && job.finalize_state !== "NOT_STARTED";
  const status = job.state === "FAILED" ? "failed"
    : job.stage === "PROCESSING_COMPLETE" || job.state === "DONE" || isFinalizing ? "completed"
    : job.state === "QUEUED" ? "queued" : "running";
  return {
    id: job.id,
    url: source.normalized_url,
    title: source.title,
    kind: source.source_kind,
    creatorName: source.creator_name,
    status,
    total: job.total_videos,
    failed: job.failed_videos,
    error: job.diagnostic_code,
    message: job.public_error || videos.find((video) => video.state === "FAILED")?.public_error,
    cards: videos.filter((video) => video.state === "READY" && video.summary_markdown).map((video) => ({
      id: video.id,
      videoId: video.youtube_id,
      remote: true,
      title: video.title,
      url: video.url,
      thumbnail: /^[a-z0-9_-]{11}$/i.test(video.youtube_id)
        ? `https://i.ytimg.com/vi/${video.youtube_id}/maxresdefault.jpg` : null,
      source: video.creator_name || video.channel || "YouTube",
      author: video.creator_name || video.channel || null,
      ...summaryCardFields(video.summary_markdown),
    })),
  };
}

function error(status, code, message) {
  return json({ error: message, code }, status);
}

function json(payload, status, headers) {
  return Response.json(payload, { status, headers: { "cache-control": "no-store", ...headers } });
}
