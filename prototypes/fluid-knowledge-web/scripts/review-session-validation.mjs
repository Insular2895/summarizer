export function validateSession(payload) {
  if (!payload || typeof payload !== "object") throw new Error("Session invalide.");
  if (!Array.isArray(payload.decisions)) throw new Error("Décisions invalides.");
  const decisions = payload.decisions.map((value) => (value === "keep" || value === "discard" ? value : null));
  const decisionByVideoId = validateDecisionRecord(payload.decisionByVideoId);
  const notes = validateTextRecord(payload.notes, 100_000);
  const deepDives = validateDeepDives(payload.deepDives);
  const firstPending = decisions.findIndex((value) => !value);
  const fallbackIndex = firstPending < 0 ? decisions.length : firstPending;
  const currentIndex = Number.isInteger(payload.currentIndex)
    && payload.currentIndex >= 0
    && payload.currentIndex <= decisions.length
    ? payload.currentIndex
    : fallbackIndex;
  return {
    decisions,
    decisionByVideoId,
    notes,
    deepDives,
    currentIndex,
    finalized: Boolean(payload.finalized),
    updatedAt: new Date().toISOString(),
  };
}

function validateDecisionRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [key, decision] of Object.entries(value)) {
    if (!/^[-a-zA-Z0-9_]{4,100}$/.test(key)) throw new Error("Décisions invalides.");
    if (decision === "keep" || decision === "discard") result[key] = decision;
  }
  return result;
}

function validateTextRecord(value, maximumLength) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [key, text] of Object.entries(value)) {
    if (!/^[-a-zA-Z0-9_]{4,100}$/.test(key) || typeof text !== "string" || text.length > maximumLength) {
      throw new Error("Contenu de session invalide.");
    }
    result[key] = text;
  }
  return result;
}

function validateDeepDives(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [key, entries] of Object.entries(value)) {
    if (!/^[-a-zA-Z0-9_]{4,100}$/.test(key) || !Array.isArray(entries)) throw new Error("Approfondissements invalides.");
    result[key] = entries.slice(-50).map((entry) => {
      if (!entry || typeof entry !== "object") throw new Error("Approfondissement invalide.");
      const answer = typeof entry.answer === "string" ? entry.answer : "";
      const question = typeof entry.question === "string" ? entry.question : "";
      const excerpt = typeof entry.excerpt === "string" ? entry.excerpt : "";
      if (!answer || answer.length > 100_000 || question.length > 1_500 || excerpt.length > 4_000) {
        throw new Error("Approfondissement invalide.");
      }
      return {
        answer,
        question,
        excerpt,
        model: typeof entry.model === "string" ? entry.model.slice(0, 120) : "Gemini",
        createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
      };
    });
  }
  return result;
}
