# Où modifier

Fichier produit par `sei map` depuis `map` dans `sei.json`. Le contrôle refuse un chemin disparu.

| Pour changer | Aller dans |
| --- | --- |
| un texte | `prompts`, `src/domains/summaries/reading_instructions.py` |
| une couleur ou un espacement | Aucun : aucune interface graphique |
| une animation | Aucun : aucune interface graphique |
| une action utilisateur ou une route | `src/cli`, `src/integration` |
| un algorithme | `src/domains/evidence/detection`, `src/domains/documents/complexity_rules.py` |
| une règle métier | `src/domains` |
| un fournisseur | `src/providers`, `src/adapters` |
| le schéma SQL | `schemas` |
| une permission | Aucun : un seul utilisateur ; les droits appartiennent à Shell |
| un worker | `src/integration` |
| un plafond économique | `config/settings.yaml`, `src/domains/costs` |
| les tests | `tests` |
