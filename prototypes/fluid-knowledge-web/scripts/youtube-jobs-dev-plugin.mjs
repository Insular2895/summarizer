import { canonicalYoutubeUrl, readJsonBody, sendJson } from "./local-http.mjs";
import { localStateRoot } from "./local-state.mjs";
import { readReviewSessionSummary, sessionPath, sessionsDir } from "./review-session-store.mjs";
import { creatorName, readVideoImport, visualMode } from "./video-import.mjs";
import { validateSession } from "./review-session-validation.mjs";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { localEvents } from "./local-events.mjs";
import { hasSameOrigin, isLoopbackRequest } from "./local-request-guard.mjs";
import { readEvidenceFrame, readPlaylistCards } from "./playlist-data.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const prototypeDir = path.resolve(scriptDir, "..");
const repoDir = path.resolve(prototypeDir, "../..");

const jobsDir = path.join(localStateRoot, "web_jobs");

const pythonBin = process.env.PYTHON_BIN || path.join(repoDir, ".venv", "bin", "python");
const MAX_SOURCE_BODY_BYTES = 4 * 1024;
const MAX_SESSION_BODY_BYTES = 2 * 1024 * 1024;

const JOB_FILENAME = /^(?:youtube|video)-[a-f0-9]{20}\.json$/;
const children = new Map();

const PROVIDER_SECRET_NAMES = [
  "GEMINI_API_KEY",
  "GEMINI_SUMMARY_API_KEY",
  "GEMINI_DEEP_DIVE_API_KEY",
  "GEMINI_SUMMARY_BACKUP_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "MISTRAL_API_KEY",
  "OPENROUTER_API_KEY",
  "LLM_API_KEY",
];

function jobIdFor(url) {
  return `youtube-${createHash("sha256").update(url).digest("hex").slice(0, 20)}`;
}

function childEnvironment(source = process.env) {
  const environment = { ...source };
  for (const name of PROVIDER_SECRET_NAMES) delete environment[name];
  return environment;
}

function jobPath(jobId) {
  if (!JOB_FILENAME.test(`${jobId}.json`)) throw new Error("Identifiant de job invalide.");
  return path.join(jobsDir, `${jobId}.json`);
}

async function readJobState(jobId) {
  return JSON.parse(await fs.readFile(jobPath(jobId), "utf8"));
}

async function readJob(jobId) {
  const state = await readJobState(jobId);
  let cards = state.outputDir ? await readPlaylistCards(state.outputDir, repoDir) : [];
  if (state.mockFixture) {
    cards = JSON.parse(await fs.readFile(path.join(prototypeDir, "src", "generated", "playlist32.example.json"), "utf8"));
  }
  return { ...state, cards };
}

async function completeMockJob(state) {
  const completed = {
    ...state,
    title: "Démo locale",
    status: "completed",
    total: 3,
    done: 3,
    failed: 0,
    mockFixture: true,
    updatedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
  };
  await fs.writeFile(jobPath(state.id), `${JSON.stringify(completed, null, 2)}\n`, "utf8");
}

async function writeInitialJob(jobId, url, details) {
  await fs.mkdir(jobsDir, { recursive: true });
  const target = jobPath(jobId);
  try {
    return JSON.parse(await fs.readFile(target, "utf8"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const now = new Date().toISOString();
  const state = {
    id: jobId,
    url,
    title: "Playlist YouTube",
    status: "queued",
    total: 0,
    done: 0,
    failed: 0,
    createdAt: now,
    updatedAt: now,
    error: null,
    nextRetryAt: null,
    ...details,
  };
  await fs.writeFile(target, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  return state;
}

async function listJobs() {
  await fs.mkdir(jobsDir, { recursive: true });
  const filenames = (await fs.readdir(jobsDir)).filter((name) => JOB_FILENAME.test(name));
  const jobs = [];
  for (const filename of filenames) {
    try {
      const job = await readJob(filename.replace(/\.json$/, ""));
      jobs.push({ ...job, reviewSession: await readReviewSessionSummary(job.id) });
    } catch {
      // Keep a damaged local state isolated from the other jobs.
    }
  }
  return jobs.sort((left, right) => Date.parse(right.updatedAt || 0) - Date.parse(left.updatedAt || 0));
}

function startJob(state) {
  if (children.has(state.id) || state.status === "completed" || isProcessAlive(state.workerPid)) return;
  const child = spawn(
    pythonBin,
    ["-m", "src.web_playlist_job", "--job-id", state.id, "--url", state.url, "--state", jobPath(state.id)],
    {
      cwd: repoDir,
      env: childEnvironment(),
      stdio: "ignore",
    },
  );
  children.set(state.id, child);
  child.once("error", async () => {
    children.delete(state.id);
    const failed = { ...state, status: "failed", error: "local_runtime_unavailable", updatedAt: new Date().toISOString() };
    await fs.writeFile(jobPath(state.id), `${JSON.stringify(failed, null, 2)}\n`, "utf8").catch(() => {});
  });
  child.once("close", () => children.delete(state.id));
}

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function resumePausedJobs({ force = false } = {}) {
  await fs.mkdir(jobsDir, { recursive: true });
  const filenames = await fs.readdir(jobsDir);
  const now = Date.now();
  for (const filename of filenames.filter((name) => JOB_FILENAME.test(name))) {
    try {
      const state = JSON.parse(await fs.readFile(path.join(jobsDir, filename), "utf8"));
      const retryDue = !state.nextRetryAt || Date.parse(state.nextRetryAt) <= now;
      if (["queued", "running"].includes(state.status) || (state.status === "paused_quota" && (force || retryDue))) {
        startJob(state);
      }
    } catch {
      // A malformed local state file is ignored instead of breaking every job.
    }
  }
}

export function youtubeJobsDevPlugin() {
  let retryTimer;
  const handleKeysUpdated = () => void resumePausedJobs({ force: true });
  return {
    name: "youtube-jobs-local-api",
    configureServer(server) {
      localEvents.on("api-keys-updated", handleKeysUpdated);
      void resumePausedJobs();
      retryTimer = setInterval(() => void resumePausedJobs(), 60_000);
      retryTimer.unref?.();
      server.httpServer?.once("close", () => {
        localEvents.off("api-keys-updated", handleKeysUpdated);
        if (retryTimer) clearInterval(retryTimer);
      });

      server.middlewares.use(async (request, response, next) => {
        const requestUrl = new URL(request.url || "/", "http://local.test");
        const jobMatch = requestUrl.pathname.match(/^\/api\/youtube\/jobs\/([^/]+)$/);
        const frameMatch = requestUrl.pathname.match(/^\/api\/youtube\/jobs\/([^/]+)\/frames\/([^/]+)$/);
        const sessionMatch = requestUrl.pathname.match(/^\/api\/review-sessions\/([^/]+)$/);
        if (requestUrl.pathname !== "/api/youtube/jobs" && !jobMatch && !frameMatch && !sessionMatch) {
          next();
          return;
        }
        if (!isLoopbackRequest(request)) {
          sendJson(response, 403, { error: "Accès local uniquement." });
          return;
        }
        if (!hasSameOrigin(request, { allowMissing: request.method === "GET" })) {
          sendJson(response, 403, { error: "Origine refusée." });
          return;
        }

        try {
          if (requestUrl.pathname === "/api/youtube/jobs" && request.method === "POST") {
            let state;
            if (request.headers["content-type"]?.startsWith("multipart/form-data;")) {
              state = await readVideoImport(request, writeInitialJob);
            } else {
              const payload = await readJsonBody(request, MAX_SOURCE_BODY_BYTES);
              const url = canonicalYoutubeUrl(payload?.url);
              state = await writeInitialJob(jobIdFor(url), url, {
                visualMode: visualMode(payload?.visualMode),
                creatorName: creatorName(payload?.creatorName),
              });
            }
            const { id } = state;
            if (process.env.TRANSCRIPT_YOUTUBE_JOB_MOCK === "1") await completeMockJob(state);
            else startJob(state);
            sendJson(response, 202, await readJob(id));
            return;
          }
          if (frameMatch && request.method === "GET") {
            const state = await readJobState(frameMatch[1]);
            if (!state.outputDir) {
              sendJson(response, 404, { error: "Capture indisponible." });
              return;
            }
            const frame = await readEvidenceFrame(state.outputDir, repoDir, frameMatch[2]);
            response.statusCode = 200;
            response.setHeader("content-type", "image/jpeg");
            response.setHeader("x-content-type-options", "nosniff");
            response.setHeader("cross-origin-resource-policy", "same-origin");
            response.setHeader("cache-control", "private, max-age=300");
            response.end(frame);
            return;
          }
          if (requestUrl.pathname === "/api/youtube/jobs" && request.method === "GET") {
            sendJson(response, 200, { jobs: await listJobs() });
            return;
          }
          if (jobMatch && request.method === "GET") {
            const state = await readJob(jobMatch[1]);
            if (state.status === "paused_quota" && (!state.nextRetryAt || Date.parse(state.nextRetryAt) <= Date.now())) {
              startJob(state);
            }
            sendJson(response, 200, state);
            return;
          }
          if (jobMatch && request.method === "POST") {
            const state = await readJob(jobMatch[1]);
            if (state.kind === "video_file" && state.status === "failed") {
              sendJson(response, 409, { error: "Import terminé. Importe à nouveau le fichier." });
              return;
            }
            if (!["running", "completed"].includes(state.status)) startJob(state);
            sendJson(response, 202, state);
            return;
          }
          if (sessionMatch && request.method === "GET") {
            try {
              sendJson(response, 200, JSON.parse(await fs.readFile(sessionPath(sessionMatch[1]), "utf8")));
            } catch (error) {
              if (error?.code === "ENOENT") sendJson(response, 404, { error: "Session absente." });
              else throw error;
            }
            return;
          }
          if (sessionMatch && request.method === "POST") {
            const session = validateSession(await readJsonBody(request, MAX_SESSION_BODY_BYTES));
            await fs.mkdir(sessionsDir, { recursive: true });
            const target = sessionPath(sessionMatch[1]);
            const temporary = `${target}.tmp-${process.pid}`;
            await fs.writeFile(temporary, `${JSON.stringify(session, null, 2)}\n`, "utf8");
            await fs.rename(temporary, target);
            sendJson(response, 200, { saved: true, updatedAt: session.updatedAt });
            return;
          }
          sendJson(response, 405, { error: "Méthode non autorisée." });
        } catch (error) {
          const status = error?.code === "ENOENT" ? 404 : 400;
          sendJson(response, status, { error: error instanceof Error ? error.message : "Opération impossible." });
        }
      });
    },
  };
}
