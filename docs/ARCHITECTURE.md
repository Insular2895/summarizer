# Architecture

Le moteur résume des PDF et des vidéos sur l'ordinateur de l'utilisateur. Il fonctionne seul : aucun autre dépôt n'est lu à l'exécution.

```text
src/
  cli/            commandes et menu ; rien d'autre qu'afficher et demander
  integration/    lancement par un autre programme (docs/CONTRACTS.md)
  composition.py  le seul fichier qui relie tout
  domains/        les règles, sans disque, réseau ni fournisseur
    documents/    du PDF à la synthèse
    videos/       vidéos, playlists, reprise
    summaries/    demandes envoyées à l'IA
    evidence/     preuves : detection, ocr, validation, review, resolution, evaluation, packets
    costs/        prix, budget, réservation, consommation
    models/       contrat d'une IA, choix du modèle, découpage
    jobs/         avancement d'une playlist
  adapters/       pypdf, PyMuPDF, Tesseract, MinerU, Marker, OCRmyPDF, yt-dlp
  providers/      Gemini, Anthropic, OpenAI et compatibles
  storage/        fichiers écrits, lus, effacés
  config/         YAML, .env, dossiers du projet
```

## Trois règles

1. **Un domaine ne connaît pas la machine.** Ce dont il a besoin est décrit dans son `*_contract.py`, et `composition.py` le lui donne.
2. **On entre dans un domaine par son `__init__.py`.**
3. **Le nom d'un fichier dit son rôle** : `_rules` calcule, `_service` enchaîne, `_contract` décrit, `_repository` écrit, `_adapter` parle à un outil.

`tests/test_architecture.py` les vérifie. Pour savoir quel fichier ouvrir : [WHERE-TO-CHANGE.md](WHERE-TO-CHANGE.md).

## Parcours d'un PDF

1. Choisir un moteur de lecture ; en essayer un autre si le texte est trop pauvre.
2. Écrire la transcription.
3. Page par page : lire, passer à l'OCR si le texte manque, détecter, contrôler les calculs, écrire les preuves.
4. Faire vérifier les preuves sur image, dans la limite prévue.
5. Demander la synthèse. Si l'IA est indisponible ou refusée, les étapes 1 à 4 restent valables.

## Coût

Chaque requête réelle passe par `CallMeter`, répétitions comprises :

1. prix inconnu ou budget absent : rien n'est envoyé ;
2. le montant maximal est réservé dans le journal, sous verrou ;
3. après la réponse, la consommation annoncée le remplace. Une panne garde le maximum.

Un modèle servi par cette machine ne coûte rien et n'est jamais bloqué. `cleanup` garde le journal, sinon le budget repartirait de zéro.
