import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { extractActions, readEvidenceFrame, readPlaylistCards, stableCardId } from "../scripts/playlist-data.mjs";
import { extractSubcategories, summaryCardFields } from "../src/summary-card.mjs";

test("the card preview takes its subcategories from classification and skips internal fields", () => {
  const markdown = `## Classement proposé

- **Domaine principal :** Entrepreneuriat.
- **Domaines secondaires :** Outils, Logiciels.
- **Tags :** #interne
- **Statut source froide :** to_review
- **Raison du statut :** Cette note de travail interne contient assez de texte pour apparaître dans un résumé de secours.

## Présentation

Voici une explication concrète qui peut être lue directement sur la carte de présentation.
- **Tags :** #hors-section

### Déployer le projet
Un exemple de sous-titre lisible.`;
  assert.deepEqual(extractSubcategories(markdown), ["Outils", "Logiciels"]);
  const card = summaryCardFields(markdown);
  assert.match(card.summary, /^Voici une explication concrète/);
  assert.deepEqual(card.points, ["Déployer le projet"]);
  assert.match(card.fullSummary, /#hors-section/);
});

test("subcategories support the simple label and omit absent classification", () => {
  assert.deepEqual(extractSubcategories("## Classement propose\n\n- **Sous-catégorie :** Design.\n\n## À retenir\n- Sous-catégorie : Confusion."), ["Design"]);
  assert.deepEqual(extractSubcategories("## À retenir\n- Sous-catégorie : Non classé."), []);
});

test("extractActions keeps the concrete actions and omits their metadata", () => {
  const markdown = `
## Actions possibles

- **Action :** Créer un fichier \`.dockerignore\`.
- **Quand :** Avant tout build d'image.
- **Comment :** Exclure node_modules et .env.

- **Action :** Utiliser \`npm ci\` au lieu de \`npm install\`.
- **Risque ou limite :** Le lockfile doit être à jour.

## A retenir

- Une autre information.
`;

  assert.deepEqual(extractActions(markdown), [
    "Créer un fichier .dockerignore.",
    "Utiliser npm ci au lieu de npm install.",
  ]);
});

test("extractActions preserves an explicit no-action statement", () => {
  const markdown = `## Actions possibles\n\nPas d'action directe fiable extraite du transcript.\n\n## A retenir\n\n- Point.`;
  assert.deepEqual(extractActions(markdown), ["Pas d'action directe fiable extraite du transcript."]);
});

test("extractActions returns no invented fallback when the section is absent", () => {
  assert.deepEqual(extractActions("## A retenir\n\n- Point."), []);
});

test("stableCardId follows the playlist source position instead of the compressed file index", () => {
  assert.equal(stableCardId("video-a", "033-video-a.md", 10), "video-a-033");
  assert.equal(stableCardId("video-b", "120-video-b.md", 11), "video-b-120");
});

test("stableCardId keeps a deterministic fallback for legacy filenames", () => {
  assert.equal(stableCardId("video-a", "video-a.md", 10), "video-a-011");
});

test("a YouTube card exposes the stored creator for name-based research", async (t) => {
  const repo = await mkdtemp(path.join(tmpdir(), "summariz-creator-"));
  t.after(() => rm(repo, { recursive: true, force: true }));
  const output = path.join(repo, "output", "videos", "playlist-fixture");
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, "001-fixture-abcdefghijk.md"), [
    "---", 'title: "Deal fixture"', 'source_type: "youtube"',
    'url: "https://www.youtube.com/watch?v=abcdefghijk"',
    'channel: "Interview Channel"', 'creator_name: "Yusufa Sey"', "---", "",
    "## À retenir", "", "- Un point utile.",
  ].join("\n"));

  const [card] = await readPlaylistCards(output, repo);

  assert.equal(card.author, "Yusufa Sey");
  assert.equal(card.source, "Yusufa Sey");
  assert.equal(card.channel, "Interview Channel");
  assert.equal(card.creatorName, "Yusufa Sey");
});

test("a local video card gets structured evidence without resolving arbitrary frame paths", async (t) => {
  const repo = await mkdtemp(path.join(tmpdir(), "summariz-evidence-"));
  t.after(() => rm(repo, { recursive: true, force: true }));
  const output = path.join(repo, "output", "videos", "video-job");
  await mkdir(path.join(output, "frames"), { recursive: true });
  const frame = `${"a".repeat(32)}.jpg`;
  const jpegHeaderFixture = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const visual = { status: "complete", coverage: "segments", mode: "auto", reason: "Pertinent", plan: { format: "interface" } };
  await writeFile(path.join(output, "fiche.md"), [
    "---", 'title: "Interface de démo"', 'source_type: "video_file"',
    `url: "video:local-${"d".repeat(20)}"`, `video_analysis: ${JSON.stringify(visual)}`, "---", "",
    "## À retenir", "", "- Le bouton actif change de couleur.", "", "## Repères visuels", "",
    `![Capture à 00:04](frames/${frame})`, "![Image externe](https://example.test/image.jpg)",
  ].join("\n"));
  await writeFile(path.join(output, "frames", frame), jpegHeaderFixture);
  const [card] = await readPlaylistCards(output, repo);
  assert.equal(card.local, true);
  assert.equal(card.visual.format, "interface");
  assert.deepEqual(card.frames, [{ filename: frame, caption: "Capture à 00:04" }]);
  assert.deepEqual(await readEvidenceFrame(output, repo, frame), jpegHeaderFixture);
  await assert.rejects(readEvidenceFrame(output, repo, "../fiche.md"), /Capture invalide/);
  const symlinkName = `${"b".repeat(32)}.jpg`;
  await symlink(path.join(output, "frames", frame), path.join(output, "frames", symlinkName));
  await assert.rejects(readEvidenceFrame(output, repo, symlinkName), /Capture invalide/);
});
