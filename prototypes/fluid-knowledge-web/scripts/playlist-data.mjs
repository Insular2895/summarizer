import { promises as fs } from "node:fs";
import path from "node:path";
import { summaryCardFields } from "../src/summary-card.mjs";

export { extractActions } from "../src/summary-card.mjs";

const FRAME_NAME = /^[a-f0-9]{32}\.jpg$/;
const FRAME_REFERENCE = /^!\[([^\]\n]*)\]\(frames\/([a-f0-9]{32}\.jpg)\)$/gm;

function readFrontmatterValue(raw, key) {
  const match = raw.match(new RegExp(`^${key}:\\s*"([\\s\\S]*?)"$`, "m"));
  return match?.[1]?.trim() ?? "";
}

function stripFrontmatter(raw) {
  return raw.replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
}

export function stableCardId(videoId, filename, fallbackIndex = 0) {
  const sourcePosition = filename.match(/^(\d+)-/)?.[1];
  const suffix = sourcePosition || String(fallbackIndex + 1).padStart(3, "0");
  return `${videoId}-${suffix}`;
}

export async function readPlaylistCards(outputDir, repoDir) {
  const resolvedOutput = resolveOutputDirectory(outputDir, repoDir);

  let filenames = [];
  try {
    filenames = (await fs.readdir(resolvedOutput))
      .filter((filename) => filename.endsWith(".md"))
      .sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }

  const cards = [];
  for (const [index, filename] of filenames.entries()) {
    const raw = await fs.readFile(path.join(resolvedOutput, filename), "utf8");
    const title = readFrontmatterValue(raw, "title");
    const url = readFrontmatterValue(raw, "url");
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    const local = readFrontmatterValue(raw, "source_type") === "video_file" && /^video:local-[a-f0-9]{20}$/.test(url);
    const videoId = local ? parsed.pathname : parsed.searchParams.get("v");
    if (!title || !videoId) continue;
    const body = stripFrontmatter(raw);
    const visual = parseVisualAnalysis(raw);
    const channel = readFrontmatterValue(raw, "channel");
    const creatorName = readFrontmatterValue(raw, "creator_name");
    const author = creatorName || channel || null;
    const frames = visual ? [...body.matchAll(FRAME_REFERENCE)].map(([, caption, filename]) => ({ caption, filename })).slice(0, 3) : [];
    cards.push({
      id: stableCardId(videoId, filename, index),
      videoId,
      title,
      url,
      thumbnail: local ? null : `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
      duration: null,
      source: local ? "Vidéo importée" : author || "YouTube · synthèse",
      ...(author ? { author } : {}),
      ...(channel ? { channel } : {}),
      ...(creatorName ? { creatorName } : {}),
      ...(local ? { local: true } : {}),
      ...(visual ? { visual, frames } : {}),
      ...summaryCardFields(body),
      sourceFile: path.relative(repoDir, path.join(resolvedOutput, filename)),
    });
  }
  return cards;
}

function parseVisualAnalysis(raw) {
  const header = raw.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || "";
  const value = header.match(/^video_analysis: (\{.*\})$/m)?.[1];
  if (!value) return null;
  try {
    const { mode, status, reason, coverage, plan, synthesis } = JSON.parse(value);
    return { mode, status, reason, coverage, synthesis, format: plan?.format };
  } catch {
    return null;
  }
}

function resolveOutputDirectory(outputDir, repoDir) {
  const resolved = path.resolve(outputDir);
  const root = path.resolve(repoDir, "output", "videos");
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error("Dossier de résumés invalide.");
  }
  return resolved;
}

export async function readEvidenceFrame(outputDir, repoDir, filename) {
  if (!FRAME_NAME.test(filename)) throw new Error("Capture invalide.");
  const output = resolveOutputDirectory(outputDir, repoDir);
  const root = await fs.realpath(path.resolve(repoDir, "output", "videos"));
  const frame = path.join(output, "frames", filename);
  const resolvedOutput = await fs.realpath(output);
  if (resolvedOutput !== root && !resolvedOutput.startsWith(`${root}${path.sep}`)) {
    throw new Error("Dossier de résumés invalide.");
  }
  const resolved = await fs.realpath(frame);
  if (resolved !== path.join(resolvedOutput, "frames", filename)) throw new Error("Capture invalide.");
  const handle = await fs.open(resolved, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size < 3 || stat.size > 256 * 1024) throw new Error("Capture invalide.");
    const data = await handle.readFile();
    if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) throw new Error("Capture invalide.");
    return data;
  } finally {
    await handle.close();
  }
}
