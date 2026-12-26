# Changelog

## À venir

### Corrigé
- Le nettoyage d'un PDF ne retire plus les lignes chiffrées répétées, les lignes identiques qui se suivent, ni les fractions prises pour un numéro de page ([règle](docs/PIPELINE.md)).
- Un nombre seul ou redit dans des sous-titres n'est plus perdu.
- Une page sans texte ou abîmée est annoncée à sa place ; un PDF sans page est refusé sans dépense.

### Ajouté
- `<slug>.horodatage.md` à côté de la transcription d'une vidéo : l'heure devant chaque ligne.

## 2.0.0 · 2026-12-24

### À faire après la mise à jour
- Déclarer prix et budget dans `config/settings.yaml` (voir README, « Prix et budget »). Sans cela, les appels facturables sont refusés ; le travail local continue.

### Corrigé
- Chaque requête réelle est comptée, répétitions et relances comprises, pour Gemini, Anthropic et les services compatibles OpenAI.
- Le budget mensuel bloque avant l'envoi. Il n'était qu'affiché.
- `max_visual_calls_per_document` limite les requêtes, plus les éléments : un long document peut donc avoir moins de vérifications visuelles qu'avant.
- `cleanup --cache` n'efface plus le journal des dépenses.
- Une connexion coupée n'arrête plus le traitement du document : le travail local est gardé.
- Anthropic respecte `LLM_MODEL_*` et signale un quota épuisé.

### Changé
- Moteur rangé par domaines ([ARCHITECTURE](docs/ARCHITECTURE.md)). Commandes, menu, lanceurs, fichiers produits et demandes envoyées à l'IA restent identiques.
- Preuves d'un document produites environ trois fois plus vite.
- Dépendances fixées ; `beautifulsoup4`, `markdownify` et `pydantic`, jamais utilisés, sont retirés.

### Ajouté
- Lancement par un autre programme : [CONTRACTS](docs/CONTRACTS.md).

### Added
- Gemini summarization pipeline.
- YouTube transcript extraction and video-by-video playlist processing.
- PDF extraction hooks with MinerU and Marker fallback.
- Graphipy-ready Markdown export.
- Tests, CI, and safety documentation.
- Technical-PDF evidence pipeline with immutable source manifests, page rendering, local OCR,
  element detection, strict Gemini visual review, canonical JSON sidecars and quality reports.
- Read-only `pdf-evidence inspect` command and explicit Codex/human fallback packets.
- JSON schemas and a local-only golden-set manifest for dangerous quantitative OCR cases.

### Changed
- README updated for the local AI pipeline.
- PDF runs now preserve a separate transcription Markdown before the final synthesis and enable
  technical evidence by default.

### Fixed
- Figure references in prose no longer create duplicate evidence elements.
- Invalid or schema-drifting Gemini JSON is rejected, preserved, and repaired at most once.
