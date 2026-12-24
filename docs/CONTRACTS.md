# Contrats du moteur

Pour un programme hôte (Shell) ou une future interface. Rien ici n'est un service en ligne, un compte ou un paiement : cela appartient à Shell.

## Lancer un document

```bash
python -m src.integration --input demande.json --output reponse.json
```

| Sujet | Contrat |
| --- | --- |
| **Entrée** | `{"input": {"file": "livre.pdf", …}}`. Options : `engine`, `instruction`, `max_pages`, `ocr_language`, `technical_evidence`, `visual_review`. Un champ inconnu est refusé. |
| **Fichier** | un nom de PDF dans le dossier de la demande ; jamais un chemin |
| **Sortie** | `RunResult` de Shell : `status`, `blocks`, `error`, `metadata` |
| **Blocs** | `text` (synthèse), `table` (preuves : page, type, numéro, statut, identifiant) |
| **Fichiers** | `metadata.files` ; tout est écrit dans le dossier de la demande |
| **Coût** | `metadata.costMicros`, en millionièmes de dollar, arrondi au-dessus, présent aussi en cas d'échec |
| **Code de sortie** | 0 succès, 1 demande invalide, 2 échec du travail |

| Erreur | Réessayer ? |
| --- | --- |
| `missing_input`, `missing_file`, `invalid_file`, `invalid_option`, `invalid_json`, `input_not_found` | non |
| `document_unreadable` | une fois : une panne locale peut passer |
| `summary_unavailable` | oui ; transcription et preuves sont dans `metadata.files` |

`tests/test_integration_contract.py` joue ce contrat avec deux clients et une IA simulée.

## Fichiers produits

| Fichier | Contenu |
| --- | --- |
| `livre.md` | synthèse |
| `livre.transcription.md` | texte extrait et nettoyé |
| `livre.sidecar.json` | éléments détectés, page, zone, valeurs lues, statut ([schéma](../schemas/pdf-evidence)) |
| `livre.quality.json` | pages, requêtes, échecs, statuts |
| `livre.evidence/` | par élément : page entière, recadrage, textes, demande de relecture |
| `livre.summary-error.json` | pourquoi la synthèse manque |
| `livre.resolved.sidecar.json`, `livre.verified.md` | après correction par une personne |

## États, reprise, arrêt

| Sujet | Aujourd'hui | Ce qui manque à une interface |
| --- | --- | --- |
| **États d'une vidéo** | `pending`, `done`, `failed`, `dry-run` | — |
| **Statuts d'une preuve** | `ReviewStatus` : vérifié, à revoir, bloqué, image… | — |
| **Progression** | messages texte `[3/8]…`, reçus par la fonction `progress` | étape et total en nombres, si l'interface montre une barre |
| **Reprise** | playlist : vidéo par vidéo. PDF : à refaire entièrement. | reprise à la page, si de longs documents le justifient |
| **Annulation** | l'hôte arrête le processus ; la réservation reste comptée au maximum | arrêt propre entre deux pages |

Ces trois manques ne sont pas développés : aucun écran n'en a encore besoin.

## Consommation et limites

`config/settings.yaml`, section `usage` : prix par modèle, budget mensuel, requêtes et jetons par jour. `python -m src.cli usage` affiche le total.

**À décider avant une vente :** avec Shell, le budget du client est tenu par Shell. Le budget du moteur devient une seconde protection, par machine.

## Stockage

Un dossier par demande suffit : `document_service(progress, dossier)`. Le PDF d'origine n'est jamais modifié ; son empreinte est vérifiée à la fin.
