# Summariz · détail des éléments

Page produite par `sei project`. Ne pas modifier à la main.

## Exigences

### R-0001 · Suivi commun dans Summariz

En relecture · priorité high · source : Mission SEI V2, 24 décembre 2026, 19 h 38

**Critères d'acceptation**

- états et questions au même endroit

**Preuves**

- document · docs/project/STATUS.md

**Autorisations**

- développer · Lucas, 2026-12-24 · Mission SEI V2, 24 décembre 2026, 19 h 38, section 96 · limite : PR préparées, sans fusion

Validé par Lucas le 2026-12-24 : Mission SEI V2, 24 décembre 2026, 19 h 38, section 96

### R-0002 · Essai sur un vrai PDF et une vraie vidéo

Proposé, pas validé · priorité high · source : Mission SEI V2, 24 décembre 2026, 19 h 38

Demande le prix et le budget dans config/settings.yaml, sur le Mac de Lucas.

**Critères d'acceptation**

- coût réel comparé au coût prévu

### R-0003 · Interface de Transcript

Validé · priorité medium · source : Mission SEI V2, 24 décembre 2026, 19 h 38

Les interfaces web existent hors de main, jamais fusionnées. Pilote limité à un seul écran, Review proposé. Audit fait ; corrections, fusion et test Figma attendent chacun l'accord de Lucas.

**Critères d'acceptation**

- portée pièce par pièce, sans remplacer le moteur actuel
- rendu, gestes et animations identiques avant et après
- données fictives seulement pour les captures et Figma

**Preuves**

- test · Référence avant modification, copie isolée, données fictives : 78 essais d'interface réussis, 51 ignorés selon le format ; 17 essais Node ; compilation réussie. Essai du trousseau macOS non lancé.
- test · Écran Review extrait : CSS résolu et HTML identiques sur 30 comparaisons, 78 essais d'interface, 17 essais Node, 272 essais Python ; un essai de sélection de texte était déjà instable avant.
- review · Revue statique de l'écran Review : aucune régression identifiée ; réserves sur la fiche Figma corrigées ; droits de la miniature d'accueil à régler avant publication.

**Autorisations**

- développer · Lucas, 2026-12-31 · Lucas, session Claude Code, 31 décembre 2026 : « oui » aux quatre points proposés · limite : écran Review seulement, rendu identique, commits locaux sur feat/R-0003-interface-review ; ni push, ni fusion, ni déploiement, ni Figma
- développer · Lucas, 2026-12-31 · Lucas, session Claude Code, 31 décembre 2026 : « Oui fait ça », photo d'accueil conservée · limite : tous les écrans, rendu identique, photo de Yusufa Sey gardée ; push de la branche propre et PR en brouillon sur summarizer ; ni fusion, ni déploiement, ni Figma

Validé par Lucas le 2026-12-31 : Lucas, session Claude Code, 31 décembre 2026 : « oui » aux quatre points proposés

### R-0004 · Lire de vrais fichiers, sans simulation

En relecture · priorité medium · source : Mission de clôture de Lucas dans Claude Code, 25 décembre 2026, partie 9

PDF écrit, scanné, protégé, abîmé, vide ; vidéo sous-titrée ; IA en panne puis reprise.

**Critères d'acceptation**

- tests/test_real_files.py passe
- un fichier inutilisable est nommé, sans dépense

**Preuves**

- real · 8 essais avec de vrais fichiers créés pour cela ; la réponse de l'IA est préparée · tests/test_real_files.py
- real · Vrais PDF : quatre relevés écrits puis scannés (OCRmyPDF et Tesseract), page muette, PDF sans page, IA en panne puis reprise. Réponse de l'IA préparée. · tests/test_real_files.py

**Autorisations**

- développer · Lucas, 2026-12-25 · Mission de clôture de Lucas dans Claude Code, 25 décembre 2026 · limite : branches et PR ; ni fusion, ni dépense

Validé par Lucas le 2026-12-25 : Mission de clôture de Lucas dans Claude Code, 25 décembre 2026

## Questions

### Q-0001 · Transcript : garder dans ce dépôt, ou lui en créer un ?

Fermé · priorité medium · source : Audit du 24 décembre 2026

Recommandation : ici tant qu'il partage le moteur vidéo. 32 de ses tests passent encore. Une fusion directe donnerait 16 conflits.

### Q-0002 · Usage local, en ligne, ou les deux ?

Ouvert · priorité medium · source : docs/ROADMAP.md

En ligne demande Shell : comptes, isolement, file de travaux, budget par client.

### Q-0003 · Budget d'évaluation avec une vraie IA ?

Ouvert · priorité medium · source : docs/ROADMAP.md

### Q-0004 · Garder les lignes courtes répétées quand ce sont des chiffres ?

Fermé · priorité medium · source : tests/test_real_files.py, 25 décembre 2026

Une ligne courte vue quatre fois est prise pour un en-tête et retirée partout. Un loyer de 1 200 répété sur quatre trimestres disparaît de la transcription. Recommandation : ne jamais retirer une ligne qui contient un chiffre. Effet : quelques en-têtes datés resteraient. Règle : clean_markdown dans src/domains/documents/markdown_rules.py.

**Preuves**

- test · 1 200 sur quatre relevés, doublons qui se suivent, fraction et numéro de page. · tests/test_markdown_cleaner.py

## Risques

### K-0001 · La comparaison avant et après reste faite avec une IA simulée

Ouvert · priorité medium · source : docs/CONFORMITE.md
