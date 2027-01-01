export function sendJson(response, status, payload) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(JSON.stringify(payload));
}

export async function readJsonBody(request, maximumBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBytes) throw new Error("La requête dépasse la taille autorisée.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function canonicalYoutubeUrl(value) {
  if (typeof value !== "string" || value.length > 1_000) throw new Error("URL YouTube invalide.");
  const parsed = new URL(value.trim());
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== "https:" || !["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].includes(host)) {
    throw new Error("URL YouTube invalide.");
  }
  const list = parsed.searchParams.get("list");
  if (list) return `https://www.youtube.com/playlist?list=${encodeURIComponent(list)}`;
  const videoId = host === "youtu.be" ? parsed.pathname.slice(1) : parsed.searchParams.get("v");
  if (videoId) return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  throw new Error("Ajoute une URL de vidéo ou de playlist YouTube complète.");
}
