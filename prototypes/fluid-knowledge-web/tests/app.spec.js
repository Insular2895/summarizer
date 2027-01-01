import { expect, test } from "@playwright/test";
import { access, readFile, readdir } from "node:fs/promises";
import JSZip from "jszip";

async function openNotePanel(page, testInfo) {
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Espace de travail", exact: true }).click();
  }
  await expect(page.getByRole("textbox", { name: "Note personnelle" })).toBeVisible();
}

async function openFromMenu(page, name) {
  await page.locator(".app-header").getByRole("button", { name, exact: true }).click();
}

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.title.includes("source actions from the video sheet")) {
    await page.route("**/api/youtube/jobs", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "source-actions-test",
          title: "Actions de la fiche",
          status: "completed",
          total: 1,
          cards: [{
            id: "source-actions-video",
            title: "Une vidéo avec des actions concrètes",
            url: "https://www.youtube.com/watch?v=source-actions-video",
            thumbnail: null,
            duration: null,
            source: "YouTube · synthèse",
            summary: "Le résumé fournit des actions concrètes et directement consultables.",
            points: ["Le contenu à retenir reste distinct des actions."],
            actions: [
              "Créer un fichier .dockerignore.",
              "Utiliser npm ci dans le Dockerfile.",
              "Vérifier la taille de l’image construite.",
            ],
            fullSummary: [
              "## Actions possibles", "",
              "- **Action :** Créer un fichier `.dockerignore`.",
              "- **Action :** Utiliser `npm ci` dans le Dockerfile.",
              "- **Action :** Vérifier la taille de l’image construite.", "",
              "### Déploiement", "", "Ajouter les fichiers au projet.", "",
              "## Classement proposé", "",
              "- **Domaines secondaires :** Docker, Déploiement.",
              "- **Tags :** #test-interne",
              "- **Statut source froide :** to_review", "",
              "## À retenir", "",
              "- **Raison du statut :** Cette note interne est hors classement.",
              "- Le contexte de la fiche reste visible.",
            ].join("\n"),
          }],
        }),
      });
    });
  }
  if (testInfo.title.includes("4:3 thumbnails")) {
    const fourThreeThumbnail = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#111"/><rect y="38" width="400" height="224" fill="#f5f2dc"/></svg>')}`;
    await page.route("**/api/youtube/jobs", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "thumbnail-crop-test",
          title: "Cadrage miniature",
          status: "completed",
          total: 1,
          cards: [{
            id: "thumbnail-crop-video",
            title: "Miniature 4:3 avec bandes intégrées",
            url: "https://www.youtube.com/watch?v=thumbnail-crop-video",
            thumbnail: fourThreeThumbnail,
            duration: null,
            source: "YouTube · synthèse",
            summary: "Carte synthétique utilisée uniquement pour vérifier le recadrage de la miniature.",
            points: ["Le sujet reste centré."],
            fullSummary: "## Vérification\n\nLe recadrage supprime les bandes sans déformer l'image.",
          }],
        }),
      });
    });
  }
  await page.goto("/");
  await expect(page.getByTestId("review-page")).toBeVisible();
});

test("responsive navigation matches the viewport", async ({ page }, testInfo) => {
  const youtubeLogo = page.locator("svg.source-logo:visible");
  await expect(youtubeLogo).toBeVisible();
  await expect(youtubeLogo).toHaveCSS("color", "rgb(255, 0, 51)");
  await expect(youtubeLogo).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(youtubeLogo).toHaveCSS("box-shadow", "none");
  await expect(page.locator(".source-line:visible")).not.toContainText("YT");
  await expect(page.locator(".app-header")).toBeVisible();
  await expect(page.locator(".context-panel")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Actions possibles" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ensuite" })).toHaveCount(0);
});

test("every page sits on a plain white background", async ({ page }) => {
  await expect(page.locator(".ambient-background")).toHaveCount(0);
  for (const view of ["home", "review", "history"]) {
    await page.goto(`/?view=${view}`);
    await expect(page.locator(".workspace")).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(page.locator("body")).toHaveCSS("background-image", "none");
  }
});

/** Écart, en pixels, entre le carré de couleur et le bouton choisi. */
function shapeGap(selector) {
  return selector.evaluate((box) => {
    const style = getComputedStyle(box);
    const button = box.querySelector("[aria-current='page'], [aria-selected='true']");
    const right = box.clientWidth - button.offsetLeft - button.offsetWidth;
    return Math.abs(parseFloat(style.getPropertyValue("--slide-left")) - button.offsetLeft)
      + Math.abs(parseFloat(style.getPropertyValue("--slide-right")) - right);
  });
}

async function openLinkField(page) {
  const field = page.getByRole("textbox", { name: "URL YouTube" });
  await field.click();
  return field;
}

test("the menu pill slides under the chosen page at every width", async ({ page }) => {
  await page.goto("/?view=review");
  const menu = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(menu.getByRole("button")).toHaveText(["Accueil", "Review", "History"]);
  for (const width of [page.viewportSize().width, 320]) {
    await page.setViewportSize({ width, height: 800 });
    for (const name of ["History", "Accueil", "Review"]) {
      const choice = menu.getByRole("button", { name });
      await choice.click();
      await expect(choice).toHaveAttribute("aria-current", "page");
      await expect.poll(() => shapeGap(menu)).toBeLessThan(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.getByRole("button", { name: "Clés API" })).toBeInViewport({ ratio: 1 });
  }
});

test("the coloured shape springs past its target, then settles", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The movement is measured once.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?view=home");
  await expect(page.locator(".slide-selector")).toHaveAttribute("data-ready", "");
  const path = await page.evaluate(() => new Promise((resolve) => {
    const box = document.querySelector(".slide-selector");
    const target = box.querySelectorAll("button")[1];
    const positions = [];
    const start = performance.now();
    const read = () => {
      positions.push(parseFloat(getComputedStyle(box).getPropertyValue("--slide-left")) - target.offsetLeft);
      if (performance.now() - start < 900) requestAnimationFrame(read);
      else resolve(positions);
    };
    target.click();
    requestAnimationFrame(read);
  }));
  expect(new Set(path.map(Math.round)).size).toBeGreaterThan(5);
  expect(Math.max(...path)).toBeGreaterThan(1);
  expect(Math.abs(path.at(-1))).toBeLessThan(1);
});

test("the coloured shape does not slide when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?view=home");
  const duration = await page.locator(".slide-selector").evaluate((box) => parseFloat(getComputedStyle(box).transitionDuration));
  expect(duration).toBeLessThan(0.01);
});

test("the menu keeps its arrow keys away from the card behind it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Keyboard control is covered once.");
  await page.goto("/?view=review");
  const title = page.getByTestId("active-review-card").getByRole("heading", { level: 2 });
  const before = await title.textContent();
  const history = page.getByRole("button", { name: "History", exact: true });
  await history.focus();
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText(before);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("history-page")).toBeVisible();
});

test("Home shows the link phrase in a capsule that opens on both sides", async ({ page }) => {
  await page.goto("/?view=home");
  await expect(page.getByText("Importer une vidéo")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Analyser" })).toHaveCount(0);
  const box = () => page.locator(".link-field").evaluate((element) => {
    const { left, right, width } = element.getBoundingClientRect();
    return { center: (left + right) / 2, width };
  });
  await expect(page.getByPlaceholder("Colle ton lien YouTube")).toBeInViewport({ ratio: 1 });
  const resting = await box();
  await page.getByRole("button", { name: "Coller un lien YouTube" }).click();
  const field = page.getByRole("textbox", { name: "URL YouTube" });
  await expect(field).toBeFocused();
  await expect.poll(async () => (await box()).width).toBeGreaterThan(resting.width + 20);
  expect(Math.abs((await box()).center - resting.center)).toBeLessThan(1);
  await field.fill("https://www.youtube.com/watch?v=Io8ctiLGjbs");
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(page.getByRole("button", { name: "Lancer l’analyse" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("the link field keeps its link, clears it, then lets go with Escape", async ({ page }) => {
  await page.goto("/?view=home");
  const field = await openLinkField(page);
  await field.fill("https://www.youtube.com/watch?v=Io8ctiLGjbs");
  await field.blur();
  await expect(page.locator(".link-field")).toHaveAttribute("data-open", "true");
  await page.getByRole("button", { name: "Effacer le lien" }).click();
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(field).not.toBeFocused();
  await expect(page.locator(".link-field")).toHaveAttribute("data-open", "false");
});

test("Revenir climbs back card by card, even after a reload", async ({ page }) => {
  const title = page.getByTestId("active-review-card").getByRole("heading", { level: 2 });
  const back = page.getByRole("button", { name: "Revenir", exact: true });
  await expect(back).toBeVisible();
  await expect(back).toBeDisabled();
  for (const number of [2, 3]) {
    await page.getByRole("button", { name: "Garder", exact: true }).click();
    await expect(title).toHaveText(`Carte de démonstration ${number}`);
  }
  await page.waitForTimeout(500);
  await page.reload();
  await expect(title).toHaveText("Carte de démonstration 3");
  for (const number of [2, 1]) {
    await back.click();
    await expect(title).toHaveText(`Carte de démonstration ${number}`);
  }
  await expect(back).toBeDisabled();
});

test("each card draws its own blurred backdrop, behind the text", async ({ page }) => {
  const backdrop = page.getByTestId("card-backdrop");
  const mood = () => backdrop.locator("[data-tone]").evaluateAll((halos) => halos.map((halo) => halo.dataset.tone).sort().join());
  const composition = () => backdrop.locator("[data-tone]").evaluateAll((halos) => halos.map((halo) => halo.getAttribute("style")).join());
  await expect(backdrop.locator("[data-tone]")).toHaveCount(9);
  await expect(backdrop).toHaveCSS("pointer-events", "none");
  // Les catégories secondaires et le message sans action restent sombres sur toutes les ambiances.
  const inks = await page.getByTestId("active-review-card").evaluate((card) => {
    const style = getComputedStyle(card);
    return ["--card-ink-soft", "--review-subcategory-ink", "--review-empty-ink"].map((name) => style.getPropertyValue(name).trim());
  });
  expect(new Set(inks).size).toBe(1);
  const first = await composition();
  const firstMood = await mood();
  // Sur ordinateur, les couleurs restent derrière le texte et ne passent pas sous la miniature.
  if (page.viewportSize().width > 760) {
    const [backdropBox, mediaBox] = await Promise.all([
      backdrop.boundingBox(),
      page.getByTestId("active-review-card").locator(".thumbnail-button").boundingBox(),
    ]);
    expect(backdropBox.x).toBeGreaterThanOrEqual(mediaBox.x + mediaBox.width - 2);
  }
  await page.getByRole("button", { name: "Garder", exact: true }).click();
  await expect(page.getByTestId("active-review-card").getByRole("heading", { level: 2 })).toHaveText("Carte de démonstration 2");
  expect(await composition()).not.toBe(first);
  expect(await mood()).not.toBe(firstMood);
});

test("the example thumbnail opens its video without a play badge", async ({ page }) => {
  await page.goto("/?view=home");
  await expect(page.getByText("Aperçu d’une fiche")).toHaveCount(0);
  const link = page.getByRole("link", { name: /^Regarder .* sur YouTube$/ });
  await expect(link).toHaveAttribute("href", /youtube\.com\/watch/);
  await expect(link.locator("svg")).toHaveCount(0);
});

test("desktop Review puts the full-height thumbnail and reading area in one card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The two-column layout is measured on desktop.");
  const reviewPage = page.getByTestId("review-page");
  const reviewCard = page.getByTestId("active-review-card");
  const decisionRow = page.locator(".decision-row");
  const cardBox = await page.locator(".desktop-card-deck").boundingBox();
  const thumbnailBox = await reviewCard.locator(".thumbnail-button").boundingBox();
  const reading = reviewCard.getByRole("region", { name: "Résumé, points clés et actions" });
  const readingBox = await reading.boundingBox();
  const decisionBox = await decisionRow.boundingBox();

  await expect(reviewPage).toHaveAttribute("data-review-layout", "integrated-card");
  await expect(page.locator(".page-progress > span")).toHaveText(/^\d+ sur \d+$/);
  await expect(page.locator(".page-progress")).not.toContainText("%");
  expect(cardBox).not.toBeNull();
  expect(thumbnailBox).not.toBeNull();
  expect(readingBox).not.toBeNull();
  expect(decisionBox).not.toBeNull();
  expect(Math.abs(cardBox.height - thumbnailBox.height)).toBeLessThan(2.1);
  expect(thumbnailBox.x + thumbnailBox.width).toBeLessThan(readingBox.x);
  expect(decisionBox.y).toBeGreaterThanOrEqual(cardBox.y + cardBox.height + 13);
  await expect(reading.locator(".panel-heading > svg")).toHaveCount(0);
  await expect(reading.getByRole("heading", { name: "Actions possibles" })).toBeVisible();
  await expect(reviewCard).toHaveCSS("border-radius", "20px");
  const keepMaterial = await page.getByRole("button", { name: "Garder", exact: true }).evaluate((button) => {
    const style = getComputedStyle(button);
    return { background: style.backgroundImage, blur: style.backdropFilter, radius: style.borderRadius, shadow: style.boxShadow };
  });
  expect(keepMaterial.background).toContain("linear-gradient");
  expect(keepMaterial.blur).toBe("none");
  expect(keepMaterial.radius).toBe("16px");
  expect(keepMaterial.shadow).not.toContain("inset");
  // Un seul bouton allumé : Garder est bleu et s'éteint quand Écarter passe au violet. Plein, un bouton n'a pas de bord.
  const colours = (name) => page.getByRole("button", { name, exact: true }).evaluate((element) => {
    const { backgroundColor, borderTopColor, color } = getComputedStyle(element);
    return [backgroundColor, color, borderTopColor];
  });
  const white = "rgb(255, 255, 255)";
  await page.mouse.move(2, 2);
  const clear = "rgba(0, 0, 0, 0)";
  const ink = "rgb(24, 25, 27)";
  const discardColour = "rgb(148, 0, 153)";
  expect(await colours("Garder")).toEqual(["rgb(0, 108, 224)", white, clear]);
  expect((await colours("Écarter")).slice(1)).toEqual([ink, discardColour]);
  await expect(page.getByRole("button", { name: "Écarter", exact: true })).toHaveCSS("transition-property", "scale");
  await page.getByRole("button", { name: "Écarter", exact: true }).hover();
  expect(await colours("Écarter")).toEqual([discardColour, white, clear]);
  expect((await colours("Garder")).slice(1)).toEqual([ink, "rgb(0, 108, 224)"]);
  await page.getByRole("button", { name: "Garder", exact: true }).hover();
  expect(await colours("Garder")).toEqual(["rgb(0, 92, 204)", white, clear]);
  expect((await colours("Écarter")).slice(1)).toEqual([ink, discardColour]);
});

test("the first playlist opens Review while preparing and keeps long cards readable", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: page.viewportSize().width, height: 620 });
  const job = {
    id: "first-review-playlist",
    title: "Les bases du design produit",
    url: "https://www.youtube.com/playlist?list=first-review-playlist",
    status: "running",
    total: 18,
  };
  const video = {
    id: "first-review-video",
    title: "Construire une hiérarchie visuelle",
    url: "https://www.youtube.com/watch?v=first-review-video",
    source: "YouTube",
    duration: "12:48",
    thumbnail: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    summary: "Identifie le titre, le contenu essentiel et le point d’entrée. ".repeat(18),
    points: Array.from({ length: 12 }, (_, index) => `Point clé ${index + 1} pour rendre une fiche lisible.`),
    actions: ["Repérer l’action principale avant d’ajuster la mise en page."],
    fullSummary: "## Hiérarchie visuelle\n\nLa fiche complète de démonstration.",
  };
  await page.route("**/api/youtube/jobs", (route) => route.fulfill({ status: 202, json: { ...job, cards: [] } }));
  await page.route(`**/api/youtube/jobs/${job.id}`, (route) => route.fulfill({ json: { ...job, cards: [video] } }));
  await page.route(`**/api/review-sessions/${job.id}`, (route) => route.fulfill({ status: 404, json: {} }));

  await page.getByRole("button", { name: "Summariz, accueil" }).click();
  await (await openLinkField(page)).fill(job.url);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Ouvrir Review" }).click();
  const waiting = page.getByTestId("waiting-page");
  await expect(waiting.getByRole("heading", { name: job.title })).toBeVisible();
  await expect(waiting.getByText("Préparation de la première fiche")).toBeVisible();
  await expect(page.locator(".sidebar-progress")).toHaveCount(0);

  const review = page.getByTestId("review-page");
  await expect(review.getByText("Première fiche prête · Analyse en cours")).toBeVisible({ timeout: 9_000 });
  await expect(review.getByText("1 sur 18", { exact: true })).toBeVisible();
  const card = review.getByTestId("active-review-card");
  const reading = card.getByRole("region", { name: "Résumé, points clés et actions" });
  const source = card.locator(".source-line:visible");
  const open = card.getByRole("button", { name: "Ouvrir la fiche", exact: true });
  await expect(card.getByRole("heading", { name: video.title, level: 2 })).toBeVisible();
  const summary = reading.locator(":scope > p");
  await expect(summary).toHaveText(video.summary);
  await expect(summary).toHaveCSS("-webkit-line-clamp", "none");
  await expect(reading.locator(".context-panel section").first().locator("li:visible")).toHaveText(video.points);
  await expect(source).toBeInViewport();
  await expect(card.locator(".duration")).toHaveCount(0);
  await expect(open.locator("svg")).toHaveCount(0);
  await expect(open).toHaveCSS("font-family", /Geist Variable/);
  const action = reading.getByText(video.actions[0]);
  if (testInfo.project.name === "mobile") {
    await expect(reading).toHaveCSS("overflow-y", "visible");
    await action.scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await reading.evaluate((element) => element.scrollTop)).toBe(0);
  } else {
    await expect(reading).toHaveCSS("overflow-y", "auto");
    await reading.focus();
    const cardHeight = await card.evaluate((element) => element.clientHeight);
    await page.keyboard.press("End");
    await expect.poll(() => reading.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(action).toBeInViewport();
    expect(await card.evaluate((element) => element.clientHeight)).toBe(cardHeight);
  }
  await expect(source).not.toBeInViewport();
  await open.click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: video.title })).toBeVisible();
});

test("a phone swipe moves the page from the Review summary and the Home thumbnail", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "This regression uses Chromium touch input on a phone viewport.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const touch = await page.context().newCDPSession(page);

  async function swipeUp(target, top) {
    await page.evaluate((offset) => window.scrollTo(0, offset), top);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + Math.min(box.height / 2, 56));
    const startingScroll = await page.evaluate(() => window.scrollY);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    try {
      for (let offset = 20; offset <= 120; offset += 20) {
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - offset }] });
      }
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(startingScroll + 40);
    } finally {
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
  }

  try {
    const card = page.getByTestId("active-review-card");
    const title = await card.getByRole("heading", { level: 2 }).textContent();
    await swipeUp(card.getByRole("region", { name: "Résumé, points clés et actions" }), 70);
    await expect(card.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Summariz, accueil" }).click();
    const thumbnail = page.getByTestId("home-page").locator(".thumbnail-main");
    await expect(thumbnail).toBeVisible();
    await swipeUp(thumbnail, 180);
  } finally {
    await touch.detach();
  }
});

test("Review shows source actions from the video sheet without opening it", async ({ page }) => {
  const actionPanel = page.locator(".source-actions-panel");
  await expect(actionPanel).toBeVisible();
  await expect(actionPanel.locator("li:visible")).toHaveText([
    "Créer un fichier .dockerignore.",
    "Utiliser npm ci dans le Dockerfile.",
    "Vérifier la taille de l’image construite.",
  ]);
  await expect(actionPanel).not.toContainText("Ouvrir");
  await expect(actionPanel).not.toContainText("Écarter");
  await expect(actionPanel).not.toContainText("Garder");
  await expect(actionPanel).not.toContainText("Annuler");
  const card = page.getByTestId("active-review-card");
  await expect(card.locator(".card-subcategories")).toContainText("Docker · Déploiement");
  await card.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Une vidéo avec des actions concrètes", level: 1 })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Actions possibles", level: 2 })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Déploiement", level: 3 })).toBeVisible();
  await expect(dialog).toContainText("Le contexte de la fiche reste visible.");
  await expect(dialog).toContainText("Vérifier la taille de l’image construite.");
  await expect(dialog).not.toContainText(/#test-interne|to_review|Raison du statut/);
});

test("the Review experiment can return to the legacy desktop composition without changing progress", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The comparison flag targets the desktop experiment.");
  await page.goto("/?reviewLayout=legacy");
  await expect(page.getByTestId("review-page")).toHaveAttribute("data-review-layout", "legacy");
  await expect(page.locator(".page-progress > span")).toHaveText(/^\d+ sur \d+$/);
  await expect(page.locator(".page-progress")).not.toContainText("%");
  const panelSurface = await page.locator(".context-panel section").first().evaluate((panel) => {
    const style = getComputedStyle(panel);
    return { background: style.backgroundImage, shadow: style.boxShadow };
  });
  expect(panelSurface.background).toBe("none");
  expect(panelSurface.shadow).toBe("none");
});

test("secondary screens preserve their geometry while History uses a flat document surface", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The shared desktop material system is covered once.");
  await page.getByRole("button", { name: "Summariz, accueil", exact: true }).click();
  await (await openLinkField(page)).fill("https://www.youtube.com/watch?v=Io8ctiLGjbs");
  await expect(page.getByRole("button", { name: "Lancer l’analyse" }).locator("span")).toHaveCSS("background-image", /linear-gradient/);
  await expect(page.getByRole("region", { name: "Regarde moins. Retiens plus." })).toHaveCSS("border-radius", "20px");

  await openFromMenu(page, "Clés API");
  const dialog = page.getByRole("dialog", { name: "Clés API" });
  await expect(dialog).toHaveCSS("border-radius", "20px");
  await expect(dialog).toHaveCSS("backdrop-filter", "none");
  const keyFieldHeights = await dialog.locator(".api-key-field").evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height));
  expect(keyFieldHeights).toHaveLength(3);
  expect(Math.max(...keyFieldHeights) - Math.min(...keyFieldHeights)).toBeLessThan(1);
  const secretFieldHeights = await dialog.locator(".secret-input-wrap").evaluateAll((fields) => fields.map((field) => field.getBoundingClientRect().height));
  expect(secretFieldHeights.every((height) => Math.abs(height - 44) < 1)).toBe(true);
  const calloutMaterial = await dialog.locator(".free-key-callout").evaluate((callout) => {
    const style = getComputedStyle(callout);
    return { background: style.backgroundImage, shadow: style.boxShadow };
  });
  expect(calloutMaterial.background).toBe("none");
  expect(calloutMaterial.shadow).toBe("none");
  const closeButton = dialog.getByRole("button", { name: "Fermer" });
  await expect(closeButton).toHaveCSS("border-radius", "12px");
  await expect(closeButton).toHaveCSS("background-image", "none");
  const apiCardStyle = await dialog.locator(".api-key-field").first().evaluate((card) => {
    const style = getComputedStyle(card);
    return { background: style.backgroundImage, shadow: style.boxShadow };
  });
  expect(apiCardStyle.background).toBe("none");
  expect(apiCardStyle.shadow).toBe("none");
  await closeButton.click();
  await openFromMenu(page, "History");
  const active = page.locator(".history-active");
  await expect(active).toHaveCSS("border-radius", "20px");
  await expect(active).toHaveCSS("background-image", "none");
  await expect(active).toHaveCSS("box-shadow", "none");
});

test("the export workflow preview exposes stable, responsive and measurable states", async ({ page }) => {
  await page.goto("/?exportWorkflow=preview");
  const preview = page.getByTestId("export-workflow-preview");
  const workflow = page.getByTestId("export-workflow-animation");
  await expect(preview).toBeVisible();
  await expect(workflow).toHaveAttribute("data-status", "preparing");
  await expect(page.getByText("24 knowledge cards · PDF")).toBeVisible();

  await page.getByRole("button", { name: "Building document", exact: true }).click();
  await expect(workflow).toHaveAttribute("data-status", "processing");
  const progress = page.getByRole("progressbar", { name: "Construction du document" });
  await expect(progress).toBeVisible();
  await expect(progress).not.toHaveAttribute("aria-valuenow");

  await page.getByRole("button", { name: "Export ready", exact: true }).click();
  await expect(workflow).toHaveAttribute("data-status", "success");
  await expect(workflow.getByRole("heading", { name: "Export ready" })).toBeVisible();
  await expect(workflow.locator(".export-document-object")).toHaveCount(0);
  await expect(workflow.locator(".export-knowledge-card")).toHaveCount(0);
  await expect(workflow.locator(".export-workflow-halo")).toHaveCSS("display", "none");
  const successIcon = workflow.locator(".export-success-object");
  await expect(successIcon.locator("svg")).toBeVisible();
  expect(await successIcon.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundImage, style.backgroundColor, style.borderTopStyle, style.boxShadow];
  })).toEqual(["none", "rgba(0, 0, 0, 0)", "none", "none"]);
  await page.getByRole("button", { name: "Export interrupted", exact: true }).click();
  await expect(workflow).toHaveAttribute("data-status", "error");
  await expect(workflow.getByRole("button", { name: "Réessayer" })).toBeVisible();
  await expect(workflow.locator(".export-document-object")).toHaveCount(0);
  await expect(workflow.locator(".export-knowledge-card")).toHaveCount(0);
  await expect(workflow.locator(".export-workflow-halo")).toHaveCSS("display", "none");
  const errorIcon = workflow.locator(".export-failure-object");
  await expect(errorIcon.locator("svg")).toBeVisible();
  expect(await errorIcon.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundImage, style.backgroundColor, style.borderTopStyle, style.boxShadow];
  })).toEqual(["none", "rgba(0, 0, 0, 0)", "none", "none"]);
  const geometry = await workflow.evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(geometry.width).toBeLessThanOrEqual(440);
  expect(geometry.overflow).toBe(0);
});

test("Review keeps the thumbnail and both sections aligned at target widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The responsive acceptance widths are covered once.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 812 : 1024 });
    await page.reload();
    const card = page.getByTestId("active-review-card");
    await expect(card.locator(".card-copy")).toBeVisible();
    const thumbnail = await page.locator(".thumbnail-button").boundingBox();
    const cardBox = await card.boundingBox();
    expect(thumbnail, `thumbnail at ${width}px`).not.toBeNull();
    expect(cardBox, `card at ${width}px`).not.toBeNull();
    if (width >= 768) {
      expect(Math.abs(thumbnail.height - cardBox.height), `full-height thumbnail at ${width}px`).toBeLessThan(2.1);
    } else {
      const [source, title, points, actions] = await Promise.all([
        card.locator(".source-line:visible").boundingBox(),
        card.getByRole("heading", { level: 2 }).boundingBox(),
        card.getByRole("heading", { name: "À retenir" }).boundingBox(),
        card.getByRole("heading", { name: "Actions possibles" }).boundingBox(),
      ]);
      expect(thumbnail.x).toBeGreaterThan(cardBox.x);
      expect(thumbnail.x).toBeCloseTo(title.x, 0);
      expect(thumbnail.width).toBeCloseTo(title.width, 0);
      expect(thumbnail.width / thumbnail.height).toBeCloseTo(8 / 5, 2);
      expect(thumbnail.y).toBeGreaterThan(source.y + source.height);
      expect(title.y).toBeGreaterThan(thumbnail.y + thumbnail.height);
      expect(actions.x).toBeCloseTo(points.x, 0);
      expect(actions.y).toBeGreaterThan(points.y + points.height);
    }
    const layout = await page.evaluate(() => ({ viewport: window.innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(layout.scroll, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(layout.viewport);
  }
});

test("4:3 thumbnails keep their source resolution without an extra zoom", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The no-zoom media rule is covered once.");
  const image = page.locator(".thumbnail-main");
  await expect(image).toHaveClass("thumbnail-main");
  const crop = await image.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      naturalRatio: element.naturalWidth / element.naturalHeight,
      fit: style.objectFit,
      position: style.objectPosition,
    };
  });
  expect(crop.transform).toBe("none");
  expect(crop.naturalRatio).toBeCloseTo(4 / 3, 2);
  expect(crop.fit).toBe("cover");
  expect(crop.position).toBe("50% 50%");
  expect(await readFile("scripts/playlist-data.mjs", "utf8")).toContain("/maxresdefault.jpg");
});

test("API key settings explain Google's free keys at every viewport", async ({ page }) => {
  await openFromMenu(page, "Clés API");
  const dialog = page.getByRole("dialog", { name: "Clés API" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Gemini est le fournisseur actif");
  await expect(dialog).toContainText("OpenAI (GPT)");
  await expect(dialog).toContainText("Anthropic (Claude)");
  await expect(dialog).toContainText("deux projets Google AI Studio distincts");
  await expect(dialog.locator(".gemini-provider-logo")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Créer une clé/ })).toHaveAttribute("href", "https://ai.google.dev/gemini-api/docs/api-key");
  await expect(dialog.getByLabel("Résumés vidéo")).toHaveAttribute("type", "password");
  await expect(dialog.getByLabel("Clé de secours · résumés")).toHaveAttribute("type", "password");
  await expect(dialog.getByLabel("Approfondissements")).toHaveAttribute("type", "password");
  await expect(dialog.getByRole("button", { name: "Enregistrer" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Retirer" })).toHaveCount(0);
});

test("video analysis preference survives reload and applies to new jobs", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The shared setting and job API are covered once.");
  await openFromMenu(page, "Clés API");
  const dialog = page.getByRole("dialog", { name: "Clés API" });
  const mode = dialog.getByLabel("Analyse visuelle", { exact: true });
  await expect(mode).toHaveValue("auto");
  await mode.selectOption("always");
  await page.reload();
  await openFromMenu(page, "Clés API");
  await expect(mode).toHaveValue("always");
  await mode.selectOption("off");
  await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("button", { name: "Summariz, accueil" }).click();
  await expect(page.getByLabel(/Nom du youtubeur ou invité/)).toHaveCount(0);
  await (await openLinkField(page)).fill("https://www.youtube.com/watch?v=modeVideo01");
  const request = page.waitForRequest((entry) => new URL(entry.url()).pathname === "/api/youtube/jobs" && entry.method() === "POST");
  await page.keyboard.press("Enter");
  expect((await request).postDataJSON()).toMatchObject({
    visualMode: "off",
    creatorName: "",
  });
  await expect(page.getByRole("button", { name: "Ouvrir Review" })).toBeVisible();
});

test("API keys are saved server-side without being returned to the browser", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The local secret adapter is covered once on desktop.");
  const summaryKey = "test-summary-key-1234567890";
  const deepDiveKey = "test-deep-dive-key-1234567890";
  await openFromMenu(page, "Clés API");
  const dialog = page.getByRole("dialog", { name: "Clés API" });
  const summarySave = page.waitForRequest((request) => request.url().endsWith("/api/settings/api-keys")
    && request.method() === "POST"
    && request.postDataJSON()?.keys?.geminiSummary === summaryKey);
  await dialog.getByLabel("Résumés vidéo").fill(summaryKey);
  await dialog.getByLabel("Résumés vidéo").press("Tab");
  await summarySave;
  const deepDiveSave = page.waitForRequest((request) => request.url().endsWith("/api/settings/api-keys")
    && request.method() === "POST"
    && request.postDataJSON()?.keys?.geminiDeepDive === deepDiveKey);
  await dialog.getByLabel("Approfondissements").fill(deepDiveKey);
  await dialog.getByLabel("Approfondissements").press("Tab");
  await deepDiveSave;
  await expect(dialog.getByLabel("Résumés vidéo").locator("..").getByText("Synchronisée")).toBeVisible();
  await expect(dialog.getByLabel("Approfondissements").locator("..").getByText("Synchronisée")).toBeVisible();
  const response = await page.request.get("/api/settings/api-keys");
  const body = await response.text();
  expect(body).not.toContain(summaryKey);
  expect(body).not.toContain(deepDiveKey);
  expect(JSON.parse(body).configured).toEqual({
    geminiSummary: true,
    geminiSummaryBackup: false,
    geminiDeepDive: true,
  });
  let plaintextStoreExists = true;
  try {
    await access("test-results/api-keys.json");
  } catch {
    plaintextStoreExists = false;
  }
  expect(plaintextStoreExists).toBe(false);
});

test("API key replacement and removal synchronize automatically", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The automatic key lifecycle is covered once on desktop.");
  const requests = [];
  let configured = { geminiSummary: true, geminiSummaryBackup: false, geminiDeepDive: true };
  await page.route("**/api/settings/api-keys", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ configured, storage: "memory", legacyEnvironment: false }) });
      return;
    }
    const payload = request.postDataJSON();
    requests.push({ method: request.method(), payload });
    if (request.method() === "DELETE") configured = { ...configured, [payload.name]: false };
    if (request.method() === "POST") {
      configured = Object.keys(payload.keys || {}).reduce((state, name) => ({ ...state, [name]: true }), configured);
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ configured, storage: "memory", legacyEnvironment: false }) });
  });

  await openFromMenu(page, "Clés API");
  const dialog = page.getByRole("dialog", { name: "Clés API" });
  const summary = dialog.getByLabel("Résumés vidéo");
  await summary.fill("replacement-summary-key-1234567890");
  await summary.press("Tab");
  await expect.poll(() => requests.some((entry) => entry.method === "POST" && entry.payload.keys?.geminiSummary)).toBe(true);
  await expect(summary.locator("..").getByText("Synchronisée")).toBeVisible();

  await summary.fill("");
  await summary.press("Tab");
  await expect.poll(() => requests.some((entry) => entry.method === "DELETE" && entry.payload.name === "geminiSummary")).toBe(true);
  await expect(summary.locator("..").getByText("Ajoute une clé")).toBeVisible();
});

test("keep, Undo and keyboard shortcuts share the same decision flow", async ({ page }) => {
  const card = page.getByTestId("active-review-card");
  await expect(card).toContainText("Carte de démonstration 1");
  await expect(card.locator(".thumbnail-unavailable")).toBeVisible();
  await expect(page.getByText("1 sur 3")).toBeVisible();
  const keepButton = page.getByRole("button", { name: "Garder", exact: true });
  await keepButton.click();
  await expect(card).toContainText("Carte de démonstration 2");
  await expect(page.getByText("2 sur 3")).toBeVisible();
  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  const discardButton = page.getByRole("button", { name: "Écarter", exact: true });
  await discardButton.click();
  await expect(card).toContainText("Carte de démonstration 2");
  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  await page.keyboard.press("ArrowLeft");
  await expect(card).toContainText("Carte de démonstration 2");
});

test("horizontal drag keeps or discards without opening the detail", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The shared Motion gesture is exercised once.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const card = page.getByTestId("active-review-card");
  const box = await card.boundingBox();
  expect(box).not.toBeNull();
  await expect(page.locator(".desktop-underlay")).toHaveCount(0);

  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.45, { steps: 8 });
  await expect.poll(() => page.getByTestId("keep-swipe-layer").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.2);
  await expect(page.getByTestId("keep-swipe-layer")).toHaveCSS("background-image", /rgb\(0, 132, 255\)\)$/);
  await expect.poll(() => page.getByTestId("discard-swipe-layer").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.05);
  await page.mouse.up();
  await expect(card).toContainText("Carte de démonstration 2");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  const restoredBox = await card.boundingBox();
  await page.mouse.move(restoredBox.x + restoredBox.width * 0.65, restoredBox.y + restoredBox.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(restoredBox.x + restoredBox.width * 0.2, restoredBox.y + restoredBox.height * 0.45, { steps: 8 });
  await expect.poll(() => page.getByTestId("discard-swipe-layer").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.2);
  await expect(page.getByTestId("discard-swipe-layer")).toHaveCSS("background-image", /rgb\(148, 0, 153\)\)$/);
  await expect.poll(() => page.getByTestId("keep-swipe-layer").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(0.05);
  await page.mouse.up();
  await expect(card).toContainText("Carte de démonstration 2");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("clicking the card body opens the full card", async ({ page }) => {
  await page.getByTestId("active-review-card").getByRole("heading", { name: "Carte de démonstration 1" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Carte de démonstration 1" })).toBeVisible();
});

test("Enter opens the active Review card", async ({ page }) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Carte de démonstration 1" })).toBeVisible();
});

test("arrow keys use the rotated ease-in-out exit inside the open sheet", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The shared keyboard exit animation is exercised once.");
  const card = page.getByTestId("active-review-card");
  await page.keyboard.press("Enter");
  let dialog = page.getByRole("dialog");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAttribute("data-swipe-direction", "keep");
  await expect.poll(() => dialog.evaluate((element) => element.style.getPropertyValue("--detail-swipe-rotate"))).toBe("7deg");
  await expect(dialog.locator(".detail-swipe-layer.keep")).toHaveCSS("opacity", "0.72");
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");

  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  dialog = page.getByRole("dialog");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAttribute("data-swipe-direction", "discard");
  await expect.poll(() => dialog.evaluate((element) => element.style.getPropertyValue("--detail-swipe-rotate"))).toBe("-7deg");
  await expect(dialog.locator(".detail-swipe-layer.discard")).toHaveCSS("opacity", "0.72");
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");
});

test("up and down arrows scroll the open sheet without deciding the card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The reading-sheet keyboard scroll is covered once.");
  await page.setViewportSize({ width: 1280, height: 560 });
  const card = page.getByTestId("active-review-card");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const scrollArea = dialog.locator(".reading-dialog-scroll");
  await expect.poll(() => scrollArea.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(0);

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => scrollArea.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(dialog.locator(".long-summary")).toHaveCSS("color", "rgb(24, 25, 27)");
  const positionAfterDown = await scrollArea.evaluate((element) => element.scrollTop);
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => scrollArea.evaluate((element) => element.scrollTop)).toBeLessThan(positionAfterDown);

  await expect(dialog).toBeVisible();
  await expect(card).toContainText("Carte de démonstration 1");
});

test("an open sheet locks background scroll and restores the page position", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The shared document scroll lock is covered once.");
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.evaluate(() => window.scrollTo(0, Math.min(180, document.documentElement.scrollHeight - window.innerHeight)));
  const startingScroll = await page.evaluate(() => window.scrollY);
  expect(startingScroll).toBeGreaterThan(0);

  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("position", "fixed");
  await expect(page.locator("body")).toHaveCSS("top", `-${startingScroll}px`);

  await page.mouse.wheel(0, 1_200);
  await expect(page.locator("body")).toHaveCSS("top", `-${startingScroll}px`);

  await dialog.getByRole("button", { name: "Fermer" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("body")).toHaveCSS("position", "static");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(startingScroll);
});

test("an intentional swipe in the open sheet keeps or discards and advances", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "tablet", "Desktop and mobile layouts cover the shared open-sheet gesture.");
  const card = page.getByTestId("active-review-card");
  await page.keyboard.press("Enter");
  let dialog = page.getByRole("dialog");
  let header = dialog.locator(".reading-header");
  let box = await header.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.55, { steps: 10 });
  await page.mouse.up();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");

  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  dialog = page.getByRole("dialog");
  header = dialog.locator(".reading-header");
  box = await header.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.32, box.y + box.height * 0.55, { steps: 10 });
  await page.mouse.up();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");
});

test("the swipe tint covers the visible sheet after its content is scrolled", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The fixed desktop sheet viewport is covered once.");
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const scrollArea = dialog.locator(".reading-dialog-scroll");
  const swipeLayer = dialog.locator(".detail-swipe-layer");

  const scrollState = await scrollArea.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return { top: element.scrollTop, maximum: element.scrollHeight - element.clientHeight };
  });
  expect(scrollState.maximum).toBeGreaterThan(0);
  expect(scrollState.top).toBe(scrollState.maximum);

  const dialogBox = await dialog.boundingBox();
  const layerBox = await swipeLayer.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(layerBox).not.toBeNull();
  expect(Math.abs(layerBox.y - dialogBox.y)).toBeLessThan(2);
  expect(Math.abs((layerBox.y + layerBox.height) - (dialogBox.y + dialogBox.height))).toBeLessThan(2);

  const startX = dialogBox.x + 14;
  const y = dialogBox.y + dialogBox.height - 14;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(startX + 80, y);
  await expect(dialog).toHaveAttribute("data-swipe-direction", "keep");
  await expect.poll(() => swipeLayer.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.1);
  await page.mouse.up();
  await expect(dialog).toBeVisible();
});

test("a deliberate text selection does not move or dismiss the open sheet", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Mouse text-selection arbitration is covered once on desktop.");
  const card = page.getByTestId("active-review-card");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const paragraph = dialog.locator(".selectable-summary p").first();
  const box = await paragraph.boundingBox();
  expect(box).not.toBeNull();
  await page.evaluate(() => window.getSelection()?.removeAllRanges());

  const startX = box.x + 12;
  const selectionWidth = Math.min(190, Math.max(80, box.width - 30));
  const y = box.y + Math.min(box.height / 2, 18);
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.waitForTimeout(220);
  await page.mouse.move(startX + selectionWidth, y, { steps: 14 });
  await page.mouse.up();

  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-swiping", "false");
  await expect.poll(() => dialog.evaluate((element) => element.style.getPropertyValue("--detail-swipe-x"))).toBe("0px");
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().trim().length || 0)).toBeGreaterThan(7);
  await expect(dialog.locator(".selected-excerpt")).toBeVisible();
  await expect(card).toContainText("Carte de démonstration 1");
});

test("swipe starts from summary text and Note controls across the whole open card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The full-card desktop pointer surface is covered once.");
  const card = page.getByTestId("active-review-card");
  await page.keyboard.press("Enter");
  let dialog = page.getByRole("dialog");
  const summaryText = dialog.getByText(/Cette première carte permet de vérifier/);
  let box = await summaryText.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 22, box.y + box.height / 2 + 90, { steps: 8 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await expect(card).toContainText("Carte de démonstration 1");

  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 240, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");

  await page.getByRole("button", { name: "Revenir", exact: true }).click();
  await expect(card).toContainText("Carte de démonstration 1");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  dialog = page.getByRole("dialog");
  const note = page.getByRole("textbox", { name: "Note personnelle" });
  box = await note.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(box.x + 24, box.y + 36);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 24, box.y + 36, { steps: 10 });
  await page.mouse.up();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText("Carte de démonstration 2");
});

test("detail dialog keeps a persistent note beside the long summary and transcript", async ({ page }, testInfo) => {
  await page.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const tabs = dialog.getByRole("tablist", { name: "Contenu de la vidéo" });
  await expect(tabs).toHaveCSS("border-bottom-width", "0px");
  await expect(tabs.getByRole("tab", { name: "Résumé complet" })).toHaveCSS("border-bottom-width", "0px");
  const close = dialog.getByRole("button", { name: "Fermer", exact: true });
  await expect(close).toHaveCSS("width", "44px");
  await expect(close).toHaveCSS("height", "44px");
  await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const summary = dialog.getByRole("tabpanel", { name: "Résumé complet" });
  await expect(summary).toContainText("Données locales requises");
  await expect(summary).toContainText("Confidentialité locale");
  await expect(summary).not.toContainText("src/generated/playlist32.example.json");
  await expect(summary).not.toContainText("Sélectionne un passage pour l'approfondir avec l'IA.");
  await expect(dialog.getByText("Fiche vidéo", { exact: true })).toHaveCount(0);
  await openNotePanel(page, testInfo);
  const notePanel = dialog.getByRole("complementary", { name: "Espace de travail" });
  if (testInfo.project.name !== "mobile") {
    await expect(notePanel.getByRole("button", { name: "Fermer", exact: true })).toBeVisible();
    await close.hover({ position: { x: 6, y: 6 } });
    await expect(close).toHaveCSS("color", "rgb(9, 105, 218)");
  }
  await expect(notePanel.getByRole("heading", { name: "Espace de travail" })).toHaveCSS("color", "rgb(24, 25, 27)");
  await expect(notePanel.getByText("Note & IA", { exact: true })).toHaveCount(0);
  await expect(notePanel.getByText("Conversation IA", { exact: true })).toHaveCount(0);
  await expect(notePanel.getByText(/Pose une question sur le résumé/)).toHaveCount(0);
  await expect(notePanel.getByRole("button", { name: /Gemini/ }).locator("svg")).toHaveCount(0);
  await expect(notePanel.getByRole("button", { name: "Copier et ouvrir ChatGPT" })).toBeInViewport();
  await page.getByRole("textbox", { name: "Note personnelle" }).fill("Note persistante pour cette vidéo");
  await expect(notePanel.getByText("Enregistré automatiquement", { exact: true })).toHaveCount(0);
  if (testInfo.project.name === "desktop") {
    await expect.poll(async () => {
      const response = await page.request.get("/api/review-sessions/playlist-32");
      if (!response.ok()) return "";
      return (await response.json()).notes?.["demo-local-1"] || "";
    }).toBe("Note persistante pour cette vidéo");
  }
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Fermer l’espace de travail" }).click();
  }
  await page.getByRole("tab", { name: "Transcript" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("transcript canonique local");
  await expect(page.getByRole("link", { name: "Ouvrir la vidéo source" })).toHaveAttribute("href", "https://www.youtube.com/");
  await close.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();
  await openNotePanel(page, testInfo);
  await expect(page.getByRole("textbox", { name: "Note personnelle" })).toHaveValue("Note persistante pour cette vidéo");
});

test("a highlighted passage can be deepened with Gemini and added to the note", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The contextual AI flow is covered once on desktop.");
  await page.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();

  const paragraph = page.locator(".selectable-summary p").first();
  await paragraph.selectText();
  await page.locator(".selectable-summary").dispatchEvent("mouseup");
  await expect(page.locator(".selected-excerpt")).toBeVisible();

  await page.getByLabel("Question").fill("Quelles affirmations dois-je vérifier ?");
  await page.getByRole("button", { name: "Envoyer à Gemini" }).click();
  await expect(page.locator(".assistant-message")).toContainText("Le passage doit être relié aux mécanismes cités dans la source.");
  await expect.poll(async () => {
    const response = await page.request.get("/api/review-sessions/playlist-32");
    if (!response.ok()) return 0;
    return (await response.json()).deepDives?.["demo-local-1"]?.length || 0;
  }).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.__lastChatGptUrl = "";
    window.__copiedChatGptPrompt = "";
    window.open = (url) => {
      window.__lastChatGptUrl = String(url);
      return null;
    };
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__copiedChatGptPrompt = text;
        },
      },
    });
  });
  await page.getByRole("button", { name: "Copier et ouvrir ChatGPT" }).click();
  const chatGptTransfer = await page.evaluate(() => ({
    url: window.__lastChatGptUrl,
    prompt: window.__copiedChatGptPrompt,
  }));
  expect(chatGptTransfer.url).toBe("https://chatgpt.com/");
  expect(chatGptTransfer.prompt).toContain("Conversation déjà menée avec Gemini");
  expect(chatGptTransfer.prompt).toContain("Gemini · test local");
  expect(chatGptTransfer.prompt).toContain("Le passage doit être relié aux mécanismes cités dans la source.");
  expect(chatGptTransfer.prompt).toContain("Vérifier les affirmations avec une source primaire.");
  expect(chatGptTransfer.prompt).toContain("Quelles affirmations dois-je vérifier ?");

  await page.getByLabel("Question").fill("Et comment le vérifier concrètement ?");
  await page.getByRole("button", { name: "Envoyer à Gemini" }).click();
  await expect(page.getByText("Suite de la conversation", { exact: true })).toBeVisible();
  await expect(page.getByText(/La conversation précédente a bien été transmise/)).toBeVisible();
  await expect.poll(async () => {
    const response = await page.request.get("/api/review-sessions/playlist-32");
    if (!response.ok()) return 0;
    return (await response.json()).deepDives?.["demo-local-1"]?.length || 0;
  }).toBeGreaterThan(1);

  await page.getByRole("button", { name: "Ajouter à la Note" }).last().click();
  await expect(page.getByRole("textbox", { name: "Note personnelle" })).toHaveValue(/Approfondissement IA/);
  await expect(page.getByRole("textbox", { name: "Note personnelle" })).toHaveValue(/Vérifier les affirmations/);
});

test("the Gemini endpoint refuses a foreign web origin", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The local endpoint policy is covered once on desktop.");
  const response = await request.post("/api/ai/deep-dive", {
    headers: { origin: "https://evil.example" },
    data: {
      title: "Titre",
      url: "https://www.youtube.com/watch?v=NuYFnGlVFzA",
      excerpt: "Un passage suffisamment long pour être utilisé.",
      summary: "Résumé de contexte.",
      question: "Que faut-il vérifier ?",
    },
  });
  expect(response.status()).toBe(403);
  const settingsResponse = await request.post("/api/settings/api-keys", {
    headers: { origin: "https://evil.example" },
    data: { keys: { geminiSummary: "test-summary-key-1234567890" } },
  });
  expect(settingsResponse.status()).toBe(403);
});

test("a Gemini quota error opens the API key recovery popup", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The quota recovery path is covered once on desktop.");
  await page.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();
  await page.getByLabel("Question").fill("[quota-test]");
  await page.getByRole("button", { name: "Envoyer à Gemini" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Quota Gemini atteint" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("nouvelles vidéos");
  await dialog.getByRole("button", { name: "Ajouter une clé de secours" }).click();
  await expect(page.getByRole("dialog", { name: "Clés API" })).toContainText("quota Gemini courant est atteint");
});

test("the Summariz logo opens Home and the form and History remain usable", async ({ page }) => {
  const homeBrand = page.getByRole("button", { name: "Summariz, accueil", exact: true });
  await expect(homeBrand.locator('img[src*="summariz-logo"]')).toBeVisible();
  await expect(homeBrand).not.toContainText("Fluid Knowledge");
  await expect(page.locator(".sidebar-progress")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Home", exact: true })).toHaveCount(0);
  await homeBrand.click();
  await expect(homeBrand).toHaveAttribute("aria-current", "page");
  await (await openLinkField(page)).fill("https://youtube.com/playlist?list=demo");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Playlist prête")).toBeVisible();
  await openFromMenu(page, "History");
  await expect(page.getByTestId("history-page")).toBeVisible();
  await homeBrand.focus();
  await homeBrand.press("Enter");
  await expect(page.getByTestId("home-page")).toBeVisible();
  await expect(homeBrand).toHaveAttribute("aria-current", "page");
});

test("browser Back and Forward restore pages and preserve Review progress", async ({ page }) => {
  await page.goto("/?view=home&reviewLayout=legacy");
  const home = page.getByTestId("home-page");
  const field = home.getByRole("textbox", { name: "URL YouTube" });
  const draft = "https://www.youtube.com/watch?v=review-history";
  await (await openLinkField(page)).fill(draft);
  await openFromMenu(page, "Review");
  await expect(page).toHaveURL(/\/\?reviewLayout=legacy$/);
  await expect(page.getByTestId("review-page")).toHaveAttribute("data-review-layout", "legacy");

  const cardTitle = page.getByTestId("active-review-card").getByRole("heading");
  await expect(cardTitle).toHaveText("Carte de démonstration 1");
  const backShortcutAllowed = await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowLeft", altKey: true, bubbles: true, cancelable: true,
  })));
  expect(backShortcutAllowed).toBe(true);
  await page.getByRole("button", { name: "Garder", exact: true }).click();
  await expect(cardTitle).toHaveText("Carte de démonstration 2");
  await openFromMenu(page, "Review");
  await page.getByRole("button", { name: "Ouvrir la fiche", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goBack();
  await expect(home).toBeVisible();
  await expect(field).toHaveValue(draft);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goForward();
  await expect(page.getByTestId("review-page")).toBeVisible();
  await expect(cardTitle).toHaveText("Carte de démonstration 2");
  await expect(page.getByRole("button", { name: "Revenir", exact: true })).toBeEnabled();

  await openFromMenu(page, "History");
  await expect(page.getByTestId("history-page")).toBeVisible();
  await openFromMenu(page, "Review");
  await expect(cardTitle).toHaveText("Carte de démonstration 2");
  await page.goBack();
  await expect(page.getByTestId("history-page")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("history-page")).toBeVisible();
});

test("Home keeps Yusufa Sey as the example and opens the analyzed video in Review", async ({ page }) => {
  async function expectAlignedMedia(preview, media) {
    const [contentBox, mediaBox] = await Promise.all([
      preview.locator(".home-preview-content").boundingBox(),
      media.boundingBox(),
    ]);
    if (page.viewportSize().width <= 760) {
      const [points, actions] = await Promise.all([
        preview.getByRole("heading", { name: "À retenir" }).boundingBox(),
        preview.getByRole("heading", { name: "Actions possibles" }).boundingBox(),
      ]);
      expect(mediaBox.x).toBeCloseTo(contentBox.x, 0);
      expect(mediaBox.width).toBeCloseTo(contentBox.width, 0);
      expect(mediaBox.width / mediaBox.height).toBeCloseTo(8 / 5, 2);
      expect(contentBox.y).toBeGreaterThan(mediaBox.y + mediaBox.height);
      expect(actions.x).toBeCloseTo(points.x, 0);
      expect(actions.y).toBeGreaterThan(points.y + points.height);
      return;
    }
    expect(mediaBox.x + mediaBox.width).toBeLessThan(contentBox.x);
    expect(mediaBox.y).toBeCloseTo(contentBox.y, 0);
    expect(mediaBox.height).toBeCloseTo(contentBox.height, 0);
  }

  const thumbnail = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const video = {
    id: "home-preview-video",
    title: "Premier résultat de l’analyse",
    url: "https://www.youtube.com/watch?v=home-preview-video",
    thumbnail,
    summary: "Un résumé pour la fiche de test.",
    points: ["Lire d’abord les points clés."],
    actions: ["Noter la prochaine action."],
    fullSummary: "Un résumé pour la fiche de test.",
  };
  const job = {
    id: "home-preview-job",
    url: video.url,
    title: video.title,
    kind: "youtube_video",
    status: "completed",
    total: 1,
    cards: [video],
  };
  await page.route("**/api/youtube/jobs", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 202,
      json: job,
    });
  });
  await page.route(`**/api/youtube/jobs/${job.id}`, (route) => route.fulfill({ json: job }));

  await page.getByRole("button", { name: "Summariz, accueil", exact: true }).click();
  const homeUrl = page.url();
  const home = page.getByTestId("home-page");
  const preview = home.getByRole("region", { name: "Regarde moins. Retiens plus." });
  const field = home.getByRole("textbox", { name: "URL YouTube" });
  const exampleTitle = "If I Wanted to Pitch INVESTORS, I'd Do This";
  await expect(home.getByLabel("URL YouTube")).toHaveValue("");
  await expect(preview.getByRole("heading", { name: exampleTitle })).toBeVisible();
  await expect(preview.getByRole("link", { name: `Regarder ${exampleTitle} sur YouTube` })).toHaveAttribute("href", "https://www.youtube.com/watch?v=Io8ctiLGjbs");
  const exampleImage = preview.getByRole("img", { name: `Miniature YouTube de ${exampleTitle}` });
  await expect(exampleImage).toBeVisible();
  await expect.poll(() => exampleImage.evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(exampleImage).toHaveCSS("object-fit", "cover");
  await expectAlignedMedia(preview, exampleImage);

  const [introBox, previewBox] = await Promise.all([
    home.locator(".home-intro").boundingBox(),
    preview.boundingBox(),
  ]);
  expect(previewBox.y - introBox.y - introBox.height).toBeGreaterThanOrEqual(96);

  // Trois niveaux de titre bien distincts, et l'exemple posé sur sa propre carte.
  const [pageTitle, exampleHeading, videoTitle] = await Promise.all([1, 2, 3].map((level) =>
    home.getByRole("heading", { level }).evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))));
  expect(pageTitle).toBeGreaterThan(exampleHeading * 1.05);
  expect(exampleHeading).toBeGreaterThan(videoTitle * 1.25);
  await expect(preview.locator(".home-preview-layout")).toHaveCSS("background-color", "rgb(245, 245, 247)");

  await (await openLinkField(page)).press("Enter");
  const alert = home.getByRole("alert");
  await expect(alert).toHaveText("Colle un lien YouTube pour lancer l’analyse.");
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(home.locator(".link-field")).toHaveCSS("outline-width", "2px");

  await field.fill("lien incomplet");
  await field.press("Enter");
  await expect(alert).toContainText("Saisis une adresse complète");
  await field.fill(video.url);
  await expect(alert).toHaveCount(0);
  await field.press("Enter");

  await expect(page).toHaveURL(homeUrl);
  await expect(home.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(home.getByText("Fiche prête", { exact: true })).toBeVisible();
  await expect(preview.getByRole("heading", { level: 3 })).toHaveText(exampleTitle);
  await expect(exampleImage).toBeVisible();
  await expect(preview.getByRole("button")).toHaveCount(0);

  await home.getByRole("button", { name: "Ouvrir Review" }).click();
  const card = page.getByTestId("active-review-card");
  await expect(card.getByRole("button", { name: `Ouvrir la fiche de ${video.title}` })).toBeVisible();
  await expect(card.getByRole("img", { name: `Miniature YouTube de ${video.title}` })).toHaveAttribute("src", thumbnail);
  await expect(card.getByText(video.actions[0])).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(homeUrl);
  await expect(field).toHaveValue(video.url);
  await expect(exampleImage).toBeVisible();
  await page.reload();
  await expect(home.getByText("Fiche prête", { exact: true })).toBeVisible();
  await expect(preview.getByRole("heading", { level: 3 })).toHaveText(exampleTitle);
  await expect(exampleImage).toBeVisible();
});

test("a different playlist starts a fresh review after the previous one is archived", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The playlist replacement flow is covered once on desktop.");
  await page.evaluate(() => {
    localStorage.setItem("fluid-knowledge-playlist-32-finalized", "true");
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Playlist archivée" })).toBeVisible();
  await page.getByRole("button", { name: "Nouvelle source" }).click();
  await (await openLinkField(page)).fill("https://youtube.com/playlist?list=another-playlist");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Playlist prête")).toBeVisible();
  await page.getByRole("button", { name: "Ouvrir Review" }).click();
  await expect(page.getByTestId("active-review-card")).toContainText("Carte de démonstration 1");
  await expect(page.locator(".sidebar-progress")).toHaveCount(0);
  await expect(page.getByTestId("review-page").getByRole("heading", { level: 1 })).toHaveText("Démo locale");
});

test("the latest unfinished playlist restores its exact card, notes and decisions", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The durable local resume path is covered once on desktop.");
  const jobId = "youtube-restore-playlist-40";
  const cards = Array.from({ length: 40 }, (_, index) => ({
    id: `restore-video-${index + 1}`,
    videoId: `restore-video-${index + 1}`,
    title: `Playlist 40 · vidéo ${index + 1}`,
    url: `https://www.youtube.com/watch?v=restore-video-${index + 1}`,
    thumbnail: null,
    duration: null,
    source: "YouTube · synthèse",
    summary: `Résumé local de la vidéo ${index + 1}.`,
    points: [`Point clé ${index + 1}`],
    fullSummary: `## Résumé complet\n\nContenu de la vidéo ${index + 1}.`,
  }));
  const decisions = Array.from({ length: 40 }, (_, index) => index < 39 ? "keep" : null);
  const savedNote = "Note déjà sauvegardée pour la vidéo 33";
  const job = {
    id: jobId,
    url: "https://www.youtube.com/playlist?list=restore-playlist-40",
    title: "40",
    status: "completed",
    total: 363,
    done: 342,
    failed: 21,
    cards,
    reviewSession: {
      finalized: false,
      currentIndex: 32,
      decidedCount: 39,
      noteCount: 1,
      deepDiveVideoCount: 1,
    },
  };

  await page.addInitScript(() => localStorage.removeItem("fluid-knowledge-active-youtube-job"));
  await page.route("**/api/youtube/jobs", async (route) => {
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ jobs: [job] }) });
  });
  await page.route(`**/api/review-sessions/${jobId}`, async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          decisions,
          notes: { "restore-video-33": savedNote },
          deepDives: { "restore-video-33": [{ question: "Question sauvegardée", answer: "Réponse sauvegardée", excerpt: "Passage", model: "Gemini", createdAt: "2026-11-13T20:00:00.000Z" }] },
          currentIndex: 32,
          finalized: false,
        }),
      });
      return;
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ saved: true }) });
  });

  await page.reload();
  await expect(page.locator(".sidebar-progress")).toHaveCount(0);
  await expect(page.locator(".page-progress > span")).toHaveText("33 sur 363");
  await expect(page.getByTestId("active-review-card")).toContainText("Playlist 40 · vidéo 33");
  await expect(page.getByTestId("active-review-card")).toContainText("Gardée");
  await expect(page.getByTestId("active-review-card")).toContainText("Note enregistrée");
  await expect(page.getByTestId("active-review-card")).toContainText("IA enregistrée");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Note personnelle" })).toHaveValue(savedNote);
  await expect(page.getByText("Question sauvegardée")).toBeVisible();
});

test("History opens the active session without offering destructive deletion", async ({ page }) => {
  await openFromMenu(page, "History");
  await page.getByRole("button", { name: /Consulter Playlist 32/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Session active");
  await expect(dialog).toContainText("Pas encore choisie");
  await expect(dialog.getByRole("button", { name: "Reprendre Review" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Retirer de l'historique/ })).toHaveCount(0);
});

test("History keeps only the 30 newest receipts", async ({ page }) => {
  await page.evaluate(() => {
    const receipts = Array.from({ length: 31 }, (_, index) => {
      const number = 31 - index;
      return {
        id: `receipt-${number}`,
        jobId: "playlist-32",
        sourceTitle: `Playlist archivée ${number}`,
        finishedAt: new Date(Date.UTC(2026, 11, number)).toISOString(),
        videoCount: 1,
        keptCount: 1,
        discardedCount: 0,
        failedCount: 0,
        finalStatus: "Terminé",
        exportStatus: "Téléchargement lancé",
        destination: "PDF propre",
        decisions: [{ id: "demo-local-1", title: `Fiche ${number}`, decision: "keep" }],
        active: false,
      };
    });
    localStorage.setItem("fluid-knowledge-history", JSON.stringify(receipts));
  });
  await page.reload();
  await openFromMenu(page, "History");

  await expect(page.getByLabel("30 reçus sur 30 maximum")).toBeVisible();
  await expect(page.getByRole("button", { name: "Consulter Playlist archivée 31" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Consulter Playlist archivée 1", exact: true })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fluid-knowledge-history") || "[]").length)).toBe(30);
});

test("clearing History removes only local receipts", async ({ page }) => {
  const destructiveRequests = [];
  page.on("request", (request) => {
    if (request.method() === "DELETE") destructiveRequests.push(request.url());
  });
  await page.evaluate(() => {
    const receipt = (number) => ({
      id: `local-receipt-${number}`,
      jobId: "playlist-32",
      sourceTitle: `Export local ${number}`,
      finishedAt: new Date(Date.UTC(2026, 11, number)).toISOString(),
      videoCount: 1,
      keptCount: 1,
      discardedCount: 0,
      failedCount: 0,
      finalStatus: "Terminé",
      exportStatus: "Reçu par l'inbox",
      destination: "Maxi Brain",
      decisions: [{ id: "demo-local-1", title: `Fiche ${number}`, decision: "keep" }],
      active: false,
    });
    localStorage.setItem("fluid-knowledge-history", JSON.stringify([receipt(2), receipt(1)]));
  });
  await page.reload();
  await openFromMenu(page, "History");
  await page.getByRole("button", { name: "Modifier" }).click();
  await page.getByRole("button", { name: "Tout vider" }).click();

  const confirmation = page.getByRole("alert");
  await expect(confirmation).toContainText("Les contenus Maxi Brain, PDF/ZIP, résumés, notes et sources restent intacts.");
  await confirmation.getByRole("button", { name: "Vider History" }).click();

  await expect(page.getByText("Aucun export terminé")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reprendre Review" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fluid-knowledge-history") || "[]"))).toEqual([]);
  expect(destructiveRequests).toEqual([]);
});

test("History groups receipts by day, then by month", async ({ page }) => {
  await page.evaluate(() => {
    const now = new Date();
    const receipt = (id, date) => ({
      id, jobId: "playlist-32", sourceTitle: `Source ${id}`, finishedAt: date.toISOString(), videoCount: 12, keptCount: 5,
      discardedCount: 7, failedCount: id === "ancienne" ? 2 : 0, finalStatus: "Terminé", exportStatus: "Téléchargement lancé",
      destination: "PDF propre", decisions: [], active: false,
    });
    localStorage.setItem("fluid-knowledge-history", JSON.stringify([
      receipt("du jour", now),
      receipt("de la veille", new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12)),
      receipt("ancienne", new Date(2025, 2, 9, 12)),
    ]));
  });
  await page.reload();
  await openFromMenu(page, "History");
  await expect(page.getByTestId("history-page").getByRole("heading", { level: 2 })).toHaveText(["Aujourd’hui", "Hier", "Mars 2025"]);
  const old = page.getByRole("region", { name: "Mars 2025" });
  await expect(old).toContainText("5 gardées sur 12 · 2 en échec · PDF propre");
  await expect(old).toContainText("9 mars");
  await old.getByRole("button", { name: "Consulter Source ancienne" }).click();
  await expect(page.getByRole("dialog")).toContainText("Source ancienne");
});

test("History supports selection and one-click receipt removal", async ({ page }) => {
  const destructiveRequests = [];
  page.on("request", (request) => {
    if (request.method() === "DELETE") destructiveRequests.push(request.url());
  });
  await page.evaluate(() => {
    const receipt = (number) => ({
      id: `editable-receipt-${number}`,
      jobId: "playlist-32",
      sourceTitle: `Reçu modifiable ${number}`,
      finishedAt: new Date(Date.UTC(2026, 11, number)).toISOString(),
      videoCount: 2,
      keptCount: 1,
      discardedCount: 1,
      failedCount: 0,
      finalStatus: "Terminé",
      exportStatus: "Téléchargement lancé",
      destination: "PDF propre",
      decisions: [
        { id: "demo-local-1", title: `Fiche gardée ${number}`, decision: "keep" },
        { id: "demo-local-2", title: `Fiche écartée ${number}`, decision: "discard" },
      ],
      active: false,
    });
    localStorage.setItem("fluid-knowledge-history", JSON.stringify([receipt(2), receipt(1)]));
  });
  await page.reload();
  await openFromMenu(page, "History");

  await page.getByRole("button", { name: "Modifier" }).click();
  await page.getByRole("button", { name: "Sélectionner Reçu modifiable 2" }).click();
  await expect(page.getByText("1 sélectionné", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retirer (1)" }).click();
  await expect(page.getByRole("button", { name: "Consulter Reçu modifiable 2" })).toHaveCount(0);

  await page.getByRole("button", { name: "Actions pour Reçu modifiable 1" }).click();
  await page.getByRole("menuitem", { name: "Retirer de History" }).click();
  await expect(page.getByText("Aucun export terminé")).toBeVisible();
  expect(destructiveRequests).toEqual([]);
});

test("the last decision ends Review, downloads a portable ZIP and creates a removable receipt", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The full export path is covered once on desktop.");
  test.setTimeout(45_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    const decisions = Array(3).fill("keep");
    decisions[2] = null;
    localStorage.setItem("fluid-knowledge-playlist-32-decisions", JSON.stringify(decisions));
    localStorage.setItem("fluid-knowledge-playlist-32-notes", JSON.stringify({ "demo-local-1": "Ma note exportée dans le ZIP" }));
  });
  await page.reload();
  await page.getByRole("button", { name: /^Garder/ }).click();

  await expect(page.getByTestId("completion-page")).toBeVisible();
  await expect(page.getByText("3", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("button", { name: /ZIP Markdown/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /PDF propre/ })).toBeVisible();
  const maxiBrainButton = page.getByRole("button", { name: /Envoyer vers Maxi Brain/ });
  await expect(maxiBrainButton).toBeVisible();
  await expect(maxiBrainButton.locator(".maxi-brain-line-icon svg")).toBeVisible();
  await expect(maxiBrainButton.locator("img")).toHaveCount(0);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /ZIP Markdown/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("playlist-32-3-videos.zip");
  const archive = await JSZip.loadAsync(await readFile(await download.path()));
  expect(archive.file("README.md")).not.toBeNull();
  expect(archive.file("manifest.json")).not.toBeNull();
  expect(Object.keys(archive.files).filter((name) => name.startsWith("videos/") && name.endsWith(".md"))).toHaveLength(3);
  const firstVideoFile = Object.keys(archive.files).find((name) => name.startsWith("videos/001-") && name.endsWith(".md"));
  expect(firstVideoFile).toBeTruthy();
  expect(await archive.file(firstVideoFile).async("string")).toContain("## Note personnelle\n\nMa note exportée dans le ZIP");

  const workflow = page.getByRole("dialog", { name: "Progression de l’export" });
  await expect(workflow.getByRole("heading", { name: "Export ready" })).toBeVisible();
  const finalizedPage = page.getByTestId("finalized-page");
  await expect(finalizedPage.locator(".completion-medallion svg")).toBeVisible();
  await expect(finalizedPage.locator(".completion-medallion img")).toHaveCount(0);
  await expect(finalizedPage.locator(".maxi-brain-line-icon svg")).toBeVisible();
  await expect(finalizedPage.locator(".maxi-brain-line-icon img")).toHaveCount(0);
  await expect(workflow).toContainText("3 knowledge cards · ZIP Markdown");
  await workflow.getByRole("button", { name: "Voir le reçu" }).click();

  const receipt = page.locator(".history-dialog");
  await expect(receipt).toContainText("Reçu d'export");
  await expect(receipt.locator(".history-receipt")).toContainText("ZIP Markdown");
  await expect(receipt.getByRole("heading", { name: "Télécharger une nouvelle copie" })).toBeVisible();
  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    receipt.getByRole("button", { name: /PDF propre/ }).click(),
  ]);
  expect(pdfDownload.suggestedFilename()).toBe("playlist-32-3-videos.pdf");
  const exportedPdf = await readFile(await pdfDownload.path());
  expect(exportedPdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  await expect(receipt.locator(".history-receipt")).toContainText("DestinationZIP Markdown");
  await expect(receipt.locator(".history-receipt")).toContainText("Dernière copiePDF");
  await receipt.getByRole("button", { name: "Retirer de l'historique" }).click();
  await expect(receipt).toContainText("Maxi Brain, les PDF/ZIP téléchargés, les résumés, notes, transcripts et sources resteront intacts.");
  await receipt.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Aucun export terminé")).toBeVisible();
});

test("the local Maxi Brain adapter returns a durable receipt", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The local adapter is environment-specific.");
  await page.evaluate(() => {
    localStorage.setItem("fluid-knowledge-playlist-32-decisions", JSON.stringify(Array(3).fill("keep")));
    localStorage.setItem("fluid-knowledge-playlist-32-notes", JSON.stringify({ "demo-local-1": "Note envoyée à Maxi Brain" }));
  });
  await page.reload();
  await page.route("**/api/exports/maxi-brain", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 220));
    await route.continue();
  }, { times: 1 });
  await page.getByRole("button", { name: /Envoyer vers Maxi Brain/ }).click();
  const workflow = page.getByRole("dialog", { name: "Progression de l’export" });
  await expect(workflow.getByRole("heading", { name: "Building document" })).toBeVisible();
  await expect(workflow.getByRole("progressbar", { name: "Construction du document" })).not.toHaveAttribute("aria-valuenow");
  await expect(workflow.getByRole("heading", { name: "Export ready" })).toBeVisible();
  await expect(workflow).toContainText("3 knowledge cards · Maxi Brain");
  await workflow.getByRole("button", { name: "Voir le reçu" }).click();
  const receipt = page.locator(".history-dialog");
  await expect(receipt).toContainText("Maxi Brain");
  await expect(receipt).toContainText("Reçu par l'inbox");
  const exportedFiles = await readdir("test-results/maxi-brain-inbox", { recursive: true });
  const exportedNotes = await Promise.all(
    exportedFiles
      .filter((name) => name.endsWith("demo-local-1.md"))
      .map((name) => readFile(`test-results/maxi-brain-inbox/${name}`, "utf8")),
  );
  expect(exportedNotes.some((contents) => contents.includes("## Note personnelle\n\nNote envoyée à Maxi Brain"))).toBe(true);

  const importId = "local-0123456789abcdef0123";
  const importReply = await page.request.post("/api/exports/maxi-brain", {
    headers: { origin: new URL(page.url()).origin },
    data: {
      receiptId: `maxi-import-${Date.now()}`,
      exportedAt: new Date().toISOString(),
      playlist: "Import de démonstration",
      entries: [{
        id: importId,
        url: `video:${importId}`,
        title: "Vidéo importée",
        fullSummary: "## Repères visuels\n\n[00:01] Un repère vérifiable.",
        note: "Note de la vidéo importée",
      }],
    },
  });
  expect(importReply.status()).toBe(201);
  const { folderName } = await importReply.json();
  const importFolder = `test-results/maxi-brain-inbox/${folderName}`;
  expect(await readFile(`${importFolder}/README.md`, "utf8")).toContain("1. Vidéo importée\n");
  const importedNote = await readFile(`${importFolder}/videos/001-${importId}.md`, "utf8");
  expect(importedNote).toContain("[00:01] Un repère vérifiable.");
  expect(importedNote).toContain("## Note personnelle\n\nNote de la vidéo importée");
});

test("the clean PDF export downloads and records its destination", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The PDF generation path is covered once on desktop.");
  await page.evaluate(() => {
    localStorage.setItem("fluid-knowledge-playlist-32-decisions", JSON.stringify(Array(3).fill("keep")));
    localStorage.setItem("fluid-knowledge-playlist-32-notes", JSON.stringify({ "demo-local-1": "Note exportee dans le PDF" }));
  });
  await page.reload();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /PDF propre/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("playlist-32-3-videos.pdf");
  const pdf = await readFile(await download.path());
  expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  expect(pdf.toString("latin1")).toContain("Note personnelle");
  expect(pdf.toString("latin1")).toContain("Note exportee dans le PDF");
  const workflow = page.getByRole("dialog", { name: "Progression de l’export" });
  await expect(workflow.getByRole("heading", { name: "Export ready" })).toBeVisible();
  await workflow.getByRole("button", { name: "Voir le reçu" }).click();
  await expect(page.locator(".history-dialog")).toContainText("PDF propre");
});
