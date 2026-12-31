import { promises as fs } from "node:fs";
import path from "node:path";
import { localStateRoot } from "./local-state.mjs";

export const sessionsDir = path.join(localStateRoot, "web_review_sessions");

export function sessionPath(sessionId) {
  if (!/^[-a-zA-Z0-9_]{4,100}$/.test(sessionId)) throw new Error("Identifiant de session invalide.");
  return path.join(sessionsDir, `${sessionId}.json`);
}

export async function readReviewSessionSummary(sessionId) {
  try {
    const session = JSON.parse(await fs.readFile(sessionPath(sessionId), "utf8"));
    const decisions = Array.isArray(session.decisions) ? session.decisions : [];
    const decisionByVideoId = session.decisionByVideoId && typeof session.decisionByVideoId === "object"
      && !Array.isArray(session.decisionByVideoId)
      ? session.decisionByVideoId
      : {};
    const notes = session.notes && typeof session.notes === "object" && !Array.isArray(session.notes) ? session.notes : {};
    const deepDives = session.deepDives && typeof session.deepDives === "object" && !Array.isArray(session.deepDives) ? session.deepDives : {};
    return {
      finalized: Boolean(session.finalized),
      currentIndex: Number.isInteger(session.currentIndex) ? session.currentIndex : null,
      decidedCount: Object.keys(decisionByVideoId).length
        || decisions.filter((value) => value === "keep" || value === "discard").length,
      noteCount: Object.values(notes).filter((value) => typeof value === "string" && value.trim()).length,
      deepDiveVideoCount: Object.values(deepDives).filter((entries) => Array.isArray(entries) && entries.length).length,
      updatedAt: typeof session.updatedAt === "string" ? session.updatedAt : null,
    };
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
