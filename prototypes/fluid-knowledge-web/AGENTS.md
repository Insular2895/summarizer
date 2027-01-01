# Prototype Instructions

## Project-specific decisions

- The 2026-12-31 redesign request ("plus premium, plus Apple, moins IA, plus épuré") supersedes the
  Liquid Glass passes, the pearl ribbon background, the desktop navigation rail and the decorative
  icons described below. Use a plain white page, one light grey (`--raised`) for fields and cards,
  and no gradient, blur or shadow on resting surfaces, buttons aside. No visible separator line: spacing and heading
  sizes alone tell the sections apart. Only dialogs and menus cast a shadow; nothing
  blurs at rest. The current choice
  carries the logo's gradient (`--action`, #0084ff to #940099). Action buttons have
  relief (light top, true hue at the word, darker base, shadow in their own
  colour), are black on white and take their colour at once on hover or
  press, with no colour transition or sweep and no edge once filled (`styles/buttons.css`). Only one
  decision button is lit: `Garder` is blue by default and goes out while `Écarter`, edged in violet,
  is aimed at. Blue is also kept for links and focus.
  Keep is blue and discard is violet, on the buttons and on the swipe tint (2027-01-01). Buttons are as
  wide as their word, never stretched. `src/components/SlideSelector.tsx` serves the menu (Accueil,
  Review, History) and the tabs of a sheet: a coloured square springs from word to word; never a burger.
  `Clés API` sits at the menu's right, as an icon on phones. The link field rests as a capsule with
  its phrase and opens on both sides (`LinkField.tsx`); Enter or the coloured magnifier starts the
  analysis, there is no `Analyser` button. The text side of a Review card has a random
  backdrop of melted colours with parallax, in a different mood from the previous card
  (`CardBackdrop.tsx`); the thumbnail side stays plain. It is the one exception to plain surfaces: its text must stay above 4.5:1.
  `Revenir` is always visible and climbs back card by card. The user removed `Importer une vidéo` from Home on
  2026-12-31; the import API still exists. The example's thumbnail opens its video, with no play badge.
  History lists receipts by day then month, without table head, chips or icon tiles. Icons come only
  from `src/components/icons.tsx` (Iconoir) and are never mixed with another family, brands aside.
  `À retenir` and `Actions possibles` carry no icon, and Gemini's mark appears only on its
  replies and Clés API. Interface text is never smaller than 12px. Radii are 20px for
  windows, 16px for cards and buttons, 14px for panels, 12px for controls (user, 2027-01-01).
  Geist, the logo, gestures and every behaviour below still apply. This direction awaits the user's
  visual validation.
- The user selected **Fluid Knowledge** as the visual direction on 2026-11-06.
- The latest radius decision supersedes earlier larger rounding: use 12px for windows, 10px for
  cards and major actions, 8px for panels, 6px for compact controls and 5px for nested controls.
  Preserve circles and true pill-shaped progress/status elements only; ordinary buttons are never
  capsules.
- The user refined the direction again on 2026-11-08 using Damir Sokolovsky's Unslop method: keep
  the Apple character, but use quieter chrome, a strict 4px rhythm, lighter type hierarchy, one blue
  accent, semantic green/red only, flatter surfaces and the genuine video thumbnail as the single
  rich visual moment. Preserve product structure and behavior; this is a polish pass, not a redesign.
- The annotated Review mock approved on 2026-11-28 is recorded in `design-qa.md`. The original
  mobile Fluid Knowledge direction is documented in `../../docs/assets/web-v1-fluid-knowledge-review-mobile.png`.
- Use Geist for all web typography, including form controls, compact labels and reading text.
- This project is the responsive Web/PC adaptation. Desktop uses a navigation rail and a two-column
  Review card. Mobile stacks the card content and uses bottom navigation.
- Use the real YouTube thumbnail supplied by video metadata whenever it is available. Generated
  imagery is fallback-only.
- For playlist prototypes, use the current long Markdown summaries under `output/videos/` as the
  content source. Never replace them with invented summaries. If a real thumbnail cannot be
  fetched, show the neutral unavailable state instead of generating or approximating one.
- Preserve visible Keep/Discard buttons, Undo, keyboard parity, reduced motion and an interruptible
  horizontal card gesture at every breakpoint.
- Review ends after the last decision instead of looping. The completion surface offers a portable
  Markdown ZIP and a clean PDF. The private Maxi Brain destination is capability-gated and must
  never appear in a public environment without the local connector.
- The password-protected Vercel site offers Maxi Brain on completion, in an archived review and
  from an existing History receipt. Send the saved selection from the browser that reviewed it.
  Report receipt after the Mac worker confirms the inbox deposit.
- In the reading view, use definition rows for the quality verdict and show the substantive summary
  with the hierarchy of the original sections. Show the secondary categories from the proposed
  classification below the title in the Review preview. Keep tags, source status, its rationale,
  and the opinions, contradictions and promotion section out of the reader. Exports use the original
  Markdown.
- History separates the active session from completed export receipts. Removing a completed receipt
  never deletes summaries, transcripts, source files, downloads or canonical library content.
- The 2026-12-13 History refinement follows a quiet document-manager pattern inspired by the user’s
  GitBook, Wise and Mobbin references: flat white surfaces, fine borders, stronger typography and one
  restrained accent. Keep the default list calm. Put selection behind a subtle `Modifier` control,
  show bulk actions only in edit mode and keep per-row actions in a compact ellipsis menu. Do not
  expose a permanent large destructive button, glassy icon tiles or decorative “AI dashboard” chrome.
  Use one consistent installed icon family and preserve the non-destructive receipt boundary.
- The former 3D emerald WebP exception for the archived-playlist confirmation and Maxi Brain send
  action is superseded by the user’s 2026-12-14 correction. Both production locations use bare local
  Animate UI-derived line icons: Check for archive confirmation and Upload for Maxi Brain, including
  the remote action. They have no image asset, tile, background, border, box shadow or colored halo.
  Preserve the surrounding layout and keep reduced-motion semantics.
- The 2026-12-20 brand decision replaces the former blue Transcript video tile with the exact local
  `src/assets/summariz-logo.svg` supplied by the user. Preserve its 229 × 178 viewBox and blue-to-purple
  gradient, render it without a tile, background, border or shadow, and pair it only with the visible
  name `Summariz`. The `Fluid Knowledge` descriptor and the desktop playlist-progress card are removed
  from the interface. Playlist progress remains available in the Review heading; the shared
  desktop/mobile lockup remains a button that returns to Home.
- The export workflow is one reusable React/Motion state machine: preparing gathers knowledge,
  processing assembles the document and success confirms the real output. Live mode must only use
  real engine events, never demo timers or fabricated percentages; use indeterminate progress when
  the engine has no measurable total. Keep the document illustration in a fixed frame, keep success
  visible until the user opens the receipt and use the local Animate UI-derived Check component.
  The looping timeline belongs only to `?exportWorkflow=preview`. Reduced motion removes travel and
  pulsation without removing status, progress meaning, recovery actions or the final confirmation.
- The 2026-12-13 final-state refinement removes the visible tile around both terminal export icons.
  Success is a bare animated Animate UI-derived Check and failure is a matching bare Triangle Alert;
  neither may have a panel background, border, rounded square or box shadow. A restrained diffuse
  halo or icon-level drop shadow is not allowed in either terminal state. Do not use shared-layout
  morphing between the document and terminal icons: it leaves stale document frames after the final
  copy changes. Remove the document/cards synchronously, then draw the terminal icon cleanly.
- The user explicitly approved this clean terminal motion on 2026-12-13 and asked to integrate it.
  The shared component is the production implementation for PDF, ZIP and both local and remote Maxi
  Brain flows; the preview route remains a non-business demo only. Do not fork a separate production
  animation or restore the superseded boxed/halo variants.
- In the large reading view, keep the unique video Note visible beside the summary on desktop and
  tablet. On mobile, expose the same Note and contextual AI tools in a bottom sheet; do not squeeze
  them into a second column.
- The annotated reading sheet starts at the video title and uses a floating active tab without a
  rule underneath. Align the side panel with the top of the reading column and place the bare close
  icon inside the panel. Keep the 44 × 44 px hit area and turn the icon blue on hover. Title the
  side panel and mobile sheet `Espace de travail` in the default ink color. Drop the local
  provenance banner, the selection hint above the summary, the routine save message and the
  conversation count. Keep one context hint near the question and pin its actions below the
  scrollable Note and replies when the viewport height allows it.
- A user can select a summary passage, ask Gemini to deepen it, then explicitly copy the answer or
  add it to the Note. Gemini calls stay server-side and use the existing Python client. The ChatGPT
  fallback copies a bounded prompt and opens the official ChatGPT site; do not invent an unsupported
  prefilled URL contract.
- Notes belong to their video and travel with every kept-video export: Markdown ZIP, clean PDF and
  the private Maxi Brain connector.
- Name the provider settings surface **Clés API**, not “Clés Gemini”, so other providers can be
  added later. Present Google as the active provider and state that Google offers free Gemini keys
  under project quotas, with a link to the official creation guide.
- On first Gemini use without a configured key, open Clés API. When Gemini reports quota exhaustion,
  show a blocking recovery dialog that explains both summaries and deep-dives may be affected and
  links back to Clés API. A configured Keychain item bypasses first-use onboarding.
- Support separate Gemini keys for summaries and deep-dives, while warning that two keys in the same
  Google project generally share the same quota. Never return stored key values to the browser.
- On macOS, persist API keys only in the Keychain service `com.graphipy.transcript.api-keys`. Never
  use a plaintext JSON file, browser storage or a committed `.env`. A legacy `.env` migration must
  verify the Keychain write before atomically removing only Gemini key lines.
- Pass a secret to a child process through bounded stdin, never command arguments or child environment.
  UI tests use the in-memory backend only; the dedicated integration test uses an isolated Keychain
  service and removes its fake entries. Production requires a per-user encrypted vault/KMS and must
  never expose an admin reveal route.
- Bind the local prototype to loopback by default. Key, Gemini and private Maxi Brain routes reject
  non-loopback clients; every mutation also requires an explicit matching browser Origin.
- Treat each submitted YouTube URL as an independent resumable job. Never reuse the archived
  Playlist 32 state for a new source, and never impose an artificial playlist-length limit.
- Process long YouTube playlists in persistent batches of 50 while preserving one continuous review.
  Surface the active batch in the UI, keep completed cards readable during quota pauses, and resume
  from the manifest instead of restarting completed videos.
- Persist decisions, per-video notes and Gemini deep dives as soon as they change. A swipe must not
  be required to save text that the user already entered.
- Persist the current Review card as `currentIndex` in the same server session and local fallback.
  When the browser has lost its active-job pointer, restore the latest unfinished job only from the
  server's non-sensitive session summary, then hydrate decisions, notes and deep dives through the
  targeted session route. Never expose note content in the job list.
- When revisiting saved cards, show compact memory markers for the prior keep/discard decision, a
  non-empty note and any saved AI conversation. These are read-only summaries of existing state;
  opening the detail remains the place to inspect or edit the saved content.
- The video thumbnail is an accessible secondary entry point to the full card on every viewport;
  dragging the card must never trigger that click accidentally. When the ChatGPT fallback is opened
  after a Gemini deep dive, its bounded copied prompt must include the current Gemini answer so the
  user can continue from the work already completed instead of restarting from the raw excerpt.
- The latest 2026-11-13 review feedback keeps Geist and the Fluid Knowledge structure but supersedes
  the persistent semantic decision colors and 16:9 media slot: Keep and Discard are neutral at rest
  and use no colored strokes. Semantic color belongs to the moving-card tint described below. The
  genuine thumbnail returns to the former full-height/full-width media format with a centered
  `cover` crop. Clicking
  anywhere on the card opens the detail unless the user is dragging or activating a nested control.
  Hide decorative shortcut/keycap icons while preserving ArrowLeft, ArrowRight and Command/Ctrl+Z.
- Gemini deep dives form one persistent bounded conversation per video. Follow-up requests send the
  recent user/assistant history to the server, use a compact video context after the first turn, and
  keep every saved turn compatible with Notes, ZIP/PDF and the private Maxi Brain export.
- The latest interaction decision supersedes the former no-swipe rule inside the reading sheet:
  Enter opens the active Review card, and a deliberate horizontal swipe can start anywhere in the
  sheet—including summary text, tabs, links, buttons and Note/AI controls—before keeping or
  discarding it. Preserve simple clicks, typing, vertical scrolling and Undo; require a horizontal
  threshold, suppress the nested click after a drag and clear incidental text selection only once
  the movement has locked horizontally.
- Arbitrate gestures that start on readable text before locking the sheet: a deliberate native text
  selection wins, a quick horizontal flick remains a decision swipe, and vertical movement remains
  scrolling. Once recognized, keep selection, horizontal swipe or vertical scroll locked for the
  rest of that pointer gesture.
- While the reading sheet is open, ArrowUp and ArrowDown scroll its internal reading viewport and may
  repeat while held. Do not intercept those keys from inputs, textareas or editable controls.
- The latest Review polish removes the `Ensuite` panel. On desktop, `À retenir` and `Raccourcis`
  form two equal-height rows aligned to the combined card and decision-control height; tablet uses
  two equal columns and mobile stacks both panels. Use Radix Bookmark and Lightning Bolt icons in
  restrained neutral glass containers.
- The latest 2026-11-13 Liquid Glass pass supersedes solid decision-button feedback and colored
  panels behind the card. Decision and Undo controls use regular-material-inspired translucent
  rounded rectangles with a bright upper specular edge, a darker lower edge, backdrop blur and a
  restrained lift/press response. During a swipe, a direction-dependent green or red layer tints the card (or
  open reading sheet) itself while it rotates; never reveal a colored underlay behind it. The tint
  is a directional black-to-semantic gradient: black on the trailing edge, green on the right exit
  and red on the left exit. Keep the reading-sheet tint pinned to the complete visible dialog viewport
  while its summary and workspace content scroll beneath it.
- Reuse that restrained material hierarchy across navigation selection, progress containers, context
  panels, source/history/completion surfaces, dialogs, tabs, Note & IA and primary/secondary actions.
  Use neutral, blue-tinted or red-tinted glass according to function without adding colored strokes.
- Treat the active `Review` navigation button as the material reference for every interactive glass
  control: an off-center white light hotspot, cool translucent gradient, subtle lower edge and short
  shadow. Reuse the same lighting construction for neutral, blue and destructive red actions; only
  the functional tint changes.
- Extend that lighting language to every card surface with a wider, softer hotspot and broader depth:
  Review card/deck, context panels, Home and History containers, completion/export cards, dialogs,
  API fields, Note & IA and assistant responses. The authentic thumbnail itself remains unfiltered
  and unmodified.
- The API-key dialog uses one strict repeated card grid: three equal-height key cards, 44px inputs,
  a full-width title/description header and a quiet sync state inside each input. The Google callout,
  inline states and security/advice cards reuse the same illuminated material; do not mix flat gray
  boxes with glass cards in this dialog.
- API-key fields own their secure lifecycle automatically: a valid replacement is saved after a
  short debounce or blur, clearing the masked field removes the stored key, and no Configure, Save
  or Remove buttons are shown. Keep Gemini as the only active Web provider until the OpenAI and
  Anthropic adapters are wired through the same server-side secret boundary; copy may describe
  those compatible future choices but must not imply that they work in the current Web UI.
- Use the installed `SiGooglegemini` brand mark throughout Note & IA instead of a generic magic wand:
  selection context, empty conversation, assistant identity and Gemini submit action. Use restrained
  system icons for adjacent semantics—circled check/reload for autosave and chat bubble for the
  conversation label—at consistent optical sizes.
- Never apply an extra CSS zoom to genuine YouTube thumbnails. Prefer `maxresdefault` when YouTube
  provides it, fall back to `hqdefault`, keep the source centered in the established media slot and
  avoid transforms that magnify low-resolution pixels.
- Review displays the genuine red YouTube SVG mark directly from React Icons Simple Icons, without
  a surrounding bubble, background, border or shadow. Never use the `YT` text abbreviation or a
  hand-drawn approximation; keep the adjacent source label readable.
- All decision swipe exits use an ease-in-out acceleration curve. The open reading sheet supports
  ArrowLeft/ArrowRight and mirrors the card with horizontal translation plus a clamped ±7° rotation;
  reduced motion still removes the travel without removing the decision.
- The 2026-11-15 user review rejected the free Unicorn embed because its published output tiles a
  visible Unicorn watermark and its motion was too subtle. Keep the ambient background entirely
  local with `src/assets/summariz-pearl-ribbons.webp`: two fixed, non-interactive image layers,
  26s/34s transform-and-opacity cycles and pointer parallax bounded to 9px horizontally and 6px
  vertically. It must remain almost white, visually quiet, behind every surface and free of
  saturated color, particles or continuous spins. On reduced motion, keep one static layer and hide
  the secondary layer. Do not add an external WebGL/runtime dependency or republish the free Unicorn
  scene. Reconsider Unicorn only after explicit validation of a watermark-free licensed output.
- The 2026-11-28 Review design puts the actual playlist name, analysis status and `current / total`
  plus percentage above one card. The first ready card replaces the preparation state in place.
  Use the true thumbnail at full height on the left, with no duration badge. Keep the summary,
  `À retenir` and `Actions possibles` in the right column. Let that content scroll when it exceeds
  the card height. Keep `Ouvrir la fiche` anchored at the bottom with a trailing chevron and place
  the decision row below the card. The mobile composition follows the shared card rule below.
  `?reviewLayout=legacy` exposes the previous composition for the same Review session.
- `Actions possibles` presents actions extracted from the corresponding section of the video sheet.
  Show the explicit empty state when there are no source actions.
- Show the supplied Review summary, every key point and every source action in full. Give the
  video title, secondary categories and section headings a clear typographic hierarchy. The
  YouTube source scrolls with the reading column on desktop and with the card on phones.
- The latest Home refinement is vertical, with the heading and source form followed by one preview
  card. On desktop and tablet, fill the left column to the height of the title, summary and details
  on the right. Use a centered crop of the video's thumbnail or fill the slot with the unavailable state.
  The Summariz logo opens the top of Home on every viewport.
  Review and History occupy the menu. Home uses `src/assets/summariz-home-pearl-ribbon.webp` through
  the local ambient system.
- Keep the Yusufa Sey example and its original thumbnail in the Home preview on every build.
  It stays visible while an analysis runs, when results arrive and after returning from Review.
  Show the analysis status and access to Review in the form.
- The Home playlist form does not ask for a creator or guest name. Derive creator identity from
  YouTube metadata after submission; keep the visible form focused on the playlist or video URL.
- On phones, Home and the active Review card start with the source and an inset 8:5 thumbnail.
  The title and summary come next, followed by `À retenir` and `Actions possibles` side by side.
  On phones, the page scrolls from the thumbnail and the summary. Desktop and tablet Review keep
  a scrollable reading area. A cancelled or mostly vertical drag returns the card to its position.
- Record section changes in native browser history so Back, Forward and the trackpad navigation
  gesture revisit Home, Review and History. Preserve the current Review card and its decisions.
  Leave modifier-arrow shortcuts to the browser and keep plain arrows and card drags for decisions.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
