# Matrice de conformité

Générée depuis `docs/conformity.json` par `sei matrix --write`. Ne pas modifier à la main.

M
o
t
e
u
r
 
S
u
m
m
a
r
i
z
,
 
m
i
s
s
i
o
n
 
d
u
 
2
4
 
d
é
c
e
m
b
r
e
 
2
0
2
6
,
 
s
e
c
t
i
o
n
s
 
2
6
 
à
 
4
1
,
 
m
ê
m
e
 
n
u
m
é
r
o
.

| Statut | Sens | Nombre |
| --- | --- | ---: |
| VERIFIED | fait, et un contrôle ou un test l'a prouvé | 11 |
| IMPLEMENTED | fait, validation incomplète | 1 |
| PARTIAL | une partie manque | 1 |
| BLOCKED | dépend d'un accès ou d'une décision | 3 |
| TODO | pas commencé | 1 |
| DEFERRED | reporté par décision | 1 |
| | **Total** | 18 |

## Moteur Summariz



| ID | Exigence | Statut | Implémentation réelle | Fichiers | Tests | Preuve | Exceptions | Blocage | Prochaine action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S-26 | Branche dédiée, périmètre du moteur | **VERIFIED** | Branche depuis `main` ; la branche web reste intacte | `docs/FUTURE-INTERFACE.md` | essai de fusion | 15 conflits mesurés, portage décrit | – | – | – |
| S-27 | Reprise du dossier de migration | **VERIFIED** | Étapes S1 à S7 suivies, un commit par nature de changement | `design-intelligence: docs/SUMMARIZ-MIGRATION.md`<br>`docs/ARCHITECTURE.md` | historique Git | déplacement seul : 235 définitions avant et après | – | – | – |
| S-28 | Interfaces existantes préservées | **VERIFIED** | 15 commandes et leurs options, menu, lanceurs, Docker, formats, demandes à l'IA | `tests/characterization/test_characterization.py`<br>`tests/characterization/reference.json` | tests/characterization/test_characterization.py | références identiques, sauf journal et deux compteurs corrigés | `Readme.md` devient `README.md` | – | – |
| S-29 | Tests avant refactoring | **VERIFIED** | Neuf parcours par la ligne de commande, puis OCR réel | `tests/characterization/test_characterization.py` | tests/characterization/test_characterization.py | écrits et passés sur le code d'origine | – | – | – |
| S-30 | Risques économiques | **VERIFIED** | Réservation du maximum, comptage de chaque requête, refus sans prix ou budget, trois fournisseurs | `src/domains/costs/call_meter_service.py`<br>`src/storage/usage_repository.py`<br>`src/providers/http_transport.py` | tests/costs | refus, erreurs, délais, répétitions, concurrence, réponses invalides, quota, budget, reprise | – | – | – |
| S-31 | Refactoring intégral | **VERIFIED** | Domaines autonomes, outils reçus en paramètre | `src/composition.py`<br>`src/domains/evidence/evidence_service.py` | tests/test_architecture.py | aucun import de la machine dans un domaine | – | – | – |
| S-34 | Algorithmes préservés | **VERIFIED** | Comparaison de l'ancien et du nouveau code sur entrées générées | `src/domains/evidence/validation/status_rules.py`<br>`src/domains/evidence/detection/detection_rules.py` | comparaison hors dépôt | 84 016 résultats identiques, messages d'erreur compris | Encre rouge : calcul plus rapide, résultat identique | – | – |
| S-35 | Non-régression : texte, OCR, pages, chiffres, budgets, concurrence, temps, mémoire | **VERIFIED** | Suite complète et mesures | `tests/test_document_service.py`<br>`tests/test_inspection.py`<br>`tests/test_review_refusals.py` | make ci | couverture du cœur au-dessus de 90 % ; preuves de 12 pages : 9,5 s puis 3,3 s ; mémoire inchangée | – | – | – |
| S-35b | Exactitude sur un vrai livre annoté | **BLOCKED** | Annotation présente, PDF absent | `tests/golden/pdf_evidence/manifest.json` | – | le PDF appartient à Lucas et ne doit pas être publié | – | PDF disponible seulement chez Lucas | lancer `./pdf-evidence score` sur le Mac, avant et après |
| S-35c | Qualité avec une vraie IA | **BLOCKED** | Aucun appel payant | `docs/ROADMAP.md` | – | demandes identiques à l'octet près | – | budget non approuvé | décision de Lucas : dix documents et un montant |
| S-35d | MinerU, Marker, OCRmyPDF et YouTube réels | **PARTIAL** | Adaptateurs déplacés sans changement de commande | `src/adapters/pdf/mineru_adapter.py`<br>`src/adapters/youtube_adapter.py` | tests/test_pdf_mineru.py | commandes vérifiées, outils simulés | – | – | un essai de chacun sur le Mac |
| S-36 | Dette | **VERIFIED** | 38 points bloquants avant, 0 après, sans exception | `sei-baseline.json` | sei check | contrôle du socle 1.4.0 | – | – | – |
| S-37 | Contrat pour Shell | **VERIFIED** | Demande, résultat, erreurs, coût, isolation des clients | `src/integration/__main__.py`<br>`docs/CONTRACTS.md` | tests/test_integration_contract.py | deux clients et une IA simulée | – | – | essai avec le vrai worker de Shell quand Lucas le décide |
| S-37b | Progression chiffrée, annulation propre, reprise d'un PDF | **TODO** | Manques décrits | `docs/CONTRACTS.md` | – | – | – | – | à faire quand un écran ou un worker en a besoin |
| S-38 | Refonte graphique | **DEFERRED** | Reportée par décision de Lucas | `docs/FUTURE-INTERFACE.md` | – | aucun écran modifié | – | Décision explicite de Lucas du 24 décembre 2026 | séance avec Lucas et ChatGPT |
| S-39 | Inventaire pour la future interface | **VERIFIED** | Besoins, données disponibles, composants réutilisables et manquants | `docs/FUTURE-INTERFACE.md` | revue du document | dix besoins | – | – | – |
| S-40 | CI bloquante | **IMPLEMENTED** | Format, règles, types, secrets, tests, couverture, vulnérabilités, image Docker | `.github/workflows/ci.yml`<br>`Makefile` | make ci | passe localement | – | – | constater le résultat sur GitHub |
| S-41 | Contrôle du socle dans la CI | **BLOCKED** | Workflow prêt, socle lu sans copie | `.github/workflows/conformity.yml`<br>`sei.json` | sei check local | 0 violation en local | – | secret `SOCLE_READ_TOKEN` à créer par Lucas | créer le secret |
