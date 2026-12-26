# Transcript et Summariz : un dépôt, deux histoires

Décision de Lucas, Q-0001 : Transcript reste dans ce dépôt. Cette page dit ce que les anciennes branches ont d'unique, pour que rien ne se perde. Contrôlé le 25 décembre 2026. Aucune branche n'est à supprimer.

## Ce que contient chaque branche

| Branche | À reprendre | État |
| --- | --- | --- |
| `feat/summariz-premium-ui` | La plus complète : elle contient `feat/web-v1`, et tout `codex/transcript-localhost-saas-20261108` sauf un commit | référence pour l'interface |
| `codex/transcript-localhost-saas-20261108` | Commit `0d9ae7f` : interface locale et chemin vers un usage en ligne | à comparer avec la précédente |
| `bibliotheque-de-babbel` | Bibliothèque de transcriptions rangées par vidéo, migration des anciens fichiers | code à reprendre, contenus à part |
| `agent/playlist-21-reading-pack` | Dix-sept fichiers de lecture d'une playlist | contenu, aucun code |
| `feat/ai-pipeline-gemini-pdf-youtube`, `feat/polish-terminal-menu-observability`, `refactor/summariz-v2-engineering-standard`, `docs/project-tracking` | rien : tout est dans `main` | historique |

## Fonctions des anciennes branches, et leur place ici

| Fonction | Où | Place dans l'architecture actuelle |
| --- | --- | --- |
| Horodatage de chaque passage | `src/converters/subtitle_timestamps.py` | **repris** dans `src/domains/videos/subtitle_rules.py`, écrit dans `<slug>.horodatage.md` |
| Bibliothèque par vidéo, sans doublon | `src/storage/youtube_library.py` | `src/storage` |
| Clé lue dans le trousseau du Mac | `src/llm/secret_store.py` | `src/adapters` |
| Événements de progression, envoi repris après coupure | `src/web_adapter`, `src/worker` | `src/integration`. Dans Shell, la file de travaux fait déjà ce travail : ne pas la doubler |
| Site et API | `web`, `cloudflare` | dépend de Q-0002, usage local ou en ligne |
| Direction de mouvement | `src/motion`, `src/summarizers/motion_director.py` | Design Intelligence couvre le sujet : décision avant reprise |

Reste à reprendre : bibliothèque, puis trousseau, qui se vérifie sur un Mac. Chacune en une PR, avec ses tests, sans toucher au moteur. Une fusion directe donnerait seize conflits et ferait revenir l'ancienne architecture.

## Ce que le moteur sait lire aujourd'hui

| Source | État | Preuve |
| --- | --- | --- |
| PDF écrit, tableau | testé réellement | `tests/test_real_files.py` |
| PDF scanné, plusieurs pages | testé réellement avec OCRmyPDF et Tesseract : chiffres répétés gardés à leur page | même fichier |
| Vidéo sous-titrée | testé réellement avec une vraie vidéo locale et yt-dlp | même fichier |
| YouTube | non vérifié ici : YouTube demande une connexion depuis un serveur | à lancer sur le Mac |
| Vidéo ou son sans sous-titres | non pris en charge : aucune reconnaissance de la parole | décision de Lucas |
| MinerU et Marker | non essayés ici, modèles de plusieurs gigaoctets | à lancer sur le Mac |
| Qualité du résumé | simulée : la réponse de l'IA est préparée | Q-0003, budget |
