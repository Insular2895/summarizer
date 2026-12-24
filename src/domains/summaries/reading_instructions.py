"""Les consignes de lecture ajoutées au prompt d'un document."""

from __future__ import annotations

CHUNK_SYNTHESIS_INSTRUCTIONS = """\
Tu analyses une partie d’un document plus long.
Ne conclus pas que le document entier est partiel.
Ta mission est de produire une synthèse partielle dense et fidèle de cette partie.

Conserve précisément :
- les thèses ;
- les arguments ;
- les concepts ;
- les exemples ;
- les noms propres ;
- les dates ;
- les mécanismes ;
- les limites ;
- les implications utiles.

N’évalue pas la qualité du chunk comme un document autonome.
Prépare cette synthèse pour une fusion finale avec les autres parties.
"""


FINAL_SYNTHESIS_INSTRUCTIONS = """\
Les textes ci-dessous sont des synthèses partielles d’un document source plus long.
Tu ne dois pas analyser la qualité des synthèses partielles.
Tu ne dois pas dire que “le document fourni est une synthèse”.
Tu dois rédiger la synthèse finale du document source original.

Objectif :
- fusionner les parties ;
- supprimer les répétitions ;
- conserver les détails importants ;
- reconstruire la thèse globale ;
- expliquer les concepts centraux ;
- récupérer les exemples majeurs ;
- produire une réponse finale directement exploitable.

Si les parties se contredisent, signale la contradiction.
Si une information est absente des parties, écris “Non précisé dans le contenu”.
"""


NEUTRAL_READING_INSTRUCTIONS = """\
Aucun objectif particulier n'a été fourni.
Produis une lecture neutre, précise et complète du document.
Commence par une vue d'ensemble courte, puis résume le document chapitre par chapitre.
Pour chaque chapitre ou grande section, indique le sujet, l'idée centrale, les mécanismes,
les exemples, les chiffres et les limites. Respecte l'ordre du document et n'invente jamais
un chapitre ou une structure absente. Si les titres sont absents ou mal extraits, utilise les
grandes sections visibles et signale l'incertitude. Termine par les concepts à retenir, les
limites du document et une synthèse finale.
"""


TARGETED_READING_INSTRUCTIONS = """\
Une consigne spécifique a été fournie par l'utilisateur.
Réponds d'abord directement à cette consigne, puis sélectionne dans le document les éléments
qui permettent d'y répondre. Distingue clairement les faits du document, les inférences et les
limites. Ne transforme pas une hypothèse de l'utilisateur en fait. Si la consigne demande une
comparaison, une méthode ou une application, donne une réponse structurée et concrète, tout en
signalant ce que le document ne permet pas d'établir.
"""
