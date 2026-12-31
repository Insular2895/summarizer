export function getRemoteAnalysis(jobId, signal) {
  const query = jobId ? `?job=${encodeURIComponent(jobId)}` : "";
  return requestSite(`/api/analysis${query}`, { signal });
}

export function launchRemoteAnalysis(url, idempotencyKey, creatorName = "") {
  return requestSite("/api/analysis", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify({ url, creatorName }),
  });
}

export function getRemoteMaxiBrainExport(jobId, signal) {
  return requestSite(`/api/maxi-brain?job=${encodeURIComponent(jobId)}`, { signal });
}

export function sendRemoteMaxiBrainExport(jobId, review) {
  return requestSite(`/api/maxi-brain?job=${encodeURIComponent(jobId)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ review }),
  });
}

async function requestSite(url, options) {
  const response = await fetch(url, {
    ...options,
    headers: { accept: "application/json", ...options.headers },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && payload?.code === "SIGN_IN_REQUIRED" && !options.signal?.aborted) {
      window.location.reload();
    }
    const error = new Error(payload?.error || "Le serveur d’analyse est indisponible.");
    error.code = payload?.code;
    error.status = response.status;
    throw error;
  }
  return payload;
}
