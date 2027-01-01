import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { localStateRoot } from "./local-state.mjs";

const MAX_IMPORT_BODY_BYTES = 64 * 1024 * 1024;
const MAX_TRANSCRIPT_BYTES = 2 * 1024 * 1024;
const VIDEO_SUFFIXES = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv"]);
const TRANSCRIPT_SUFFIXES = new Set([".vtt", ".srt", ".txt"]);

let importing = false;

export function visualMode(value) {
  if (value == null) return "auto";
  if (!["auto", "always", "off"].includes(value)) throw new Error("Mode d’analyse visuelle invalide.");
  return value;
}

export function creatorName(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw new Error("Nom du youtubeur invalide.");
  const normalized = value.replace(/[\x00-\x1f\x7f]+/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  if (normalized.length > 120) throw new Error("Le nom du youtubeur est limité à 120 caractères.");
  return normalized;
}

async function* boundedUpload(request) {
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_IMPORT_BODY_BYTES) throw new Error("L’import est limité à 64 Mio.");
    yield chunk;
  }
}

export async function readVideoImport(request, writeInitialJob) {
  if (importing) throw new Error("Un import vidéo est déjà en cours.");
  const length = Number(request.headers["content-length"]);
  if (!Number.isSafeInteger(length) || length <= 0 || length > MAX_IMPORT_BODY_BYTES) {
    throw new Error("L’import est limité à 64 Mio.");
  }
  importing = true;
  let directory;
  try {
    const multipart = new Request("http://localhost/import", {
      method: "POST",
      headers: { "content-type": request.headers["content-type"] },
      body: Readable.toWeb(Readable.from(boundedUpload(request))),
      duplex: "half",
    });
    const data = await multipart.formData();
    const video = data.get("video");
    const transcript = data.get("transcript");
    const videoSuffix = video instanceof File ? path.extname(video.name).toLowerCase() : "";
    const transcriptSuffix = transcript instanceof File ? path.extname(transcript.name).toLowerCase() : null;
    if (!VIDEO_SUFFIXES.has(videoSuffix) || !video.size) throw new Error("Choisis une vidéo MP4, MOV, M4V, WebM ou MKV.");
    if (transcript !== null && (!TRANSCRIPT_SUFFIXES.has(transcriptSuffix) || !transcript.size || transcript.size > MAX_TRANSCRIPT_BYTES)) {
      throw new Error("La transcription doit être un fichier SRT, VTT ou TXT de 2 Mio maximum.");
    }
    const mode = visualMode(data.get("visualMode"));
    const id = `video-${randomBytes(10).toString("hex")}`;
    const imports = path.join(localStateRoot, "web_imports");
    await fs.mkdir(imports, { recursive: true, mode: 0o700 });
    const target = path.join(imports, id);
    await fs.mkdir(target, { mode: 0o700 });
    directory = target;
    await fs.writeFile(path.join(directory, `source${videoSuffix}`), Buffer.from(await video.arrayBuffer()), { mode: 0o600 });
    if (transcriptSuffix) {
      await fs.writeFile(path.join(directory, `captions${transcriptSuffix}`), Buffer.from(await transcript.arrayBuffer()), { mode: 0o600 });
    }
    const title = path.basename(video.name, path.extname(video.name)).replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 180) || "Vidéo importée";
    return await writeInitialJob(id, `video:${id}`, {
      title, kind: "video_file", videoSuffix, transcriptSuffix, visualMode: mode,
    });
  } catch (error) {
    if (directory) await fs.rm(directory, { recursive: true, force: true });
    throw error;
  } finally {
    importing = false;
  }
}
