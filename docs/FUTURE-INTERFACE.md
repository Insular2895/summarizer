# Future interface : inventaire

**Refonte graphique : DEFERRED, par décision de Lucas.** Cette page recense des besoins. Elle ne choisit ni écran, ni couleur, ni logo.

| Besoin | Ce que le moteur donne déjà | Composant de Design Intelligence |
| --- | --- | --- |
| Importer un document | demande contrôlée, erreurs codées | à créer : dépôt de fichier |
| Suivre | messages d'étape | `status` ; à créer : progression d'une tâche |
| Lire la synthèse | Markdown | typographie du registre |
| Lire le PDF | numéro de page et zone de chaque preuve | à créer : lecteur PDF avec zone surlignée |
| Voir les preuves | image, texte lu, statut, alertes | tableau, badge de statut |
| Corriger une valeur | `review-template` puis `resolve` | formulaire |
| Historique | fichiers dans `output/` | tableau, état vide |
| Exporter | Markdown, JSON, Graphipy | bouton, menu |
| Régler | modèles, prix, limites en YAML | formulaire |
| Attente, erreur, rien à montrer | états et codes d'erreur | états du registre |

Les trois composants à créer sont génériques. Ils ne seront faits qu'une fois le besoin validé.

**Prérequis avec Lucas et ChatGPT :** public visé, usage local ou en ligne, ordre des écrans, direction visuelle. Pistes déjà écrites, non validées : `docs/SUMMARIZ-MIGRATION.md` dans Design Intelligence.

## La branche web existante

`feat/summariz-premium-ui` contient un worker, un adaptateur web, une API Cloudflare, une interface et des prototypes, jamais fusionnés. Elle est intacte. Un essai de fusion donne 15 conflits, dus aux fichiers déplacés.

**Portage conseillé, sans fusion directe :**

| Sur la branche | Destination |
| --- | --- |
| `src/web_adapter`, `src/web_playlist_job.py`, `src/worker` | à comparer d'abord à Shell, qui a déjà file, bail, reprise et comptes |
| `src/llm/gemini_client.py` | inutile en l'état : le comptage est refait. Relire ses autres changements. |
| `src/llm/secret_store.py` | `src/config/` |
| `src/converters/subtitle_timestamps.py` | `src/domains/videos/` |
| `src/motion`, `src/summarizers/motion_director.py` | `src/domains/motion/` |
| `src/exporters/graphipy.py` | règles dans un domaine `export`, écriture dans `src/storage/` |
| `src/storage/youtube_library*.py`, `output_organizer.py` | `src/storage/` |
| `web/`, `prototypes/`, `cloudflare/` | attendre la direction graphique et le choix d'hébergement |
