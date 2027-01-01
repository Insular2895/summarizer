# Fluid Knowledge Web/PC — Design QA

## 2026-12-20 — Allègement de la navigation

- Source visuelle de vérité : les deux recadrages fournis par l’utilisateur désignent explicitement
  le sous-titre `Fluid Knowledge` et la carte latérale de progression comme éléments à retirer.
- Implémentation : [état archivé desktop](qa/2026-12-20-brand-cleanup/desktop-finalized.png) à
  1440 × 900 CSS/pixels et [accueil mobile](qa/2026-12-20-brand-cleanup/mobile-home.png) à
  390 × 844 CSS/pixels, densité 1. Le [comparatif avant/après](qa/2026-12-20-brand-cleanup/comparison.png)
  reprend les captures du logo validées juste avant et les nouveaux rendus.
- Comparaison pleine vue : la barre desktop conserve Summariz, Review, History et Clés API, sans
  carte de playlist en bas. L’en-tête mobile conserve le logo, le nom et les réglages, sans deuxième
  ligne. Les zones de contenu et la navigation basse ne bougent pas.
- Comparaison ciblée : le texte calculé des deux lockups est exactement `Summariz`. Le DOM contient
  0 occurrence exacte de `Fluid Knowledge` et 0 `.sidebar-progress` sur desktop comme sur mobile.
- Typographie : Geist et le poids du nom restent inchangés. Espacement : le lockup reste centré dans
  sa hauteur et la suppression de la carte libère le bas de la barre sans trou. Couleurs et asset :
  le SVG et son dégradé restent inchangés. Copie : seuls les deux éléments demandés sont retirés.
- Interaction : le suivi métier et la progression dans l’en-tête Review sont conservés ; seul leur
  doublon latéral disparaît. Aucune erreur console ou `pageerror` pendant les captures.
- Historique de comparaison : la première capture après retrait ne présente aucun écart P0/P1/P2.
  Aucun P3 n’est retenu.

final result: passed

## 2026-12-20 — Identité Summariz

- Source visuelle de vérité : SVG exact fourni par l’utilisateur, conservé dans
  `src/assets/summariz-logo.svg` avec son viewBox 229 × 178 et son dégradé `#0084FF` vers `#940099`.
- Implémentation : [vue desktop](qa/2026-12-20-summariz-logo/desktop.png) à 1440 × 900 CSS/pixels,
  [vue mobile](qa/2026-12-20-summariz-logo/mobile.png) à 390 × 844 CSS/pixels, densité 1. Le même
  composant de marque est utilisé dans la barre latérale et l’en-tête compact.
- Comparaison pleine vue : la hiérarchie et la géométrie des écrans restent inchangées ; seul le
  bloc de marque remplace la tuile vidéo Transcript par le symbole Summariz et le nom visible
  `Summariz`. Aucun débordement ou déplacement de navigation n’est visible.
- Comparaison ciblée : [source et deux intégrations côte à côte](qa/2026-12-20-summariz-logo/comparison.png).
  La source a été capturée à 229 × 178 pixels ; les lockups desktop et mobile ont été capturés dans
  leur taille rendue. Le symbole mesure 36 × 27,97 px sur desktop et 32 × 24,86 px sur mobile, avec
  image source naturelle 229 × 178. Le fond et l’ombre calculés du slot sont `none`/transparents.
- Typographie : Geist, poids, hiérarchie et interlignage du lockup existant sont conservés ; seul le
  nom de marque devient `Summariz`. Espacement : le rythme 40/36 px du slot existant est conservé.
  Couleurs : le gradient original n’est pas remappé. Qualité d’image : asset vectoriel local, net,
  sans halo ni rasterisation. Copie : le descripteur `Fluid Knowledge` reste inchangé.
- Interaction : le clic et l’activation clavier du lockup ramènent toujours à Home depuis History.
  Le test dédié passe sur desktop, tablette et mobile. Aucune erreur console ou `pageerror` pendant
  les captures.
- Historique de comparaison : la première capture de cette intégration ne présente aucun écart
  P0/P1/P2 ; aucune boucle corrective n’a été nécessaire. Aucun P3 n’est retenu.

final result: passed

## 2026-12-14 — Intégration réelle des icônes finales

- Correction de périmètre après retour utilisateur : la validation précédente concernait le flux
  d’export, mais les deux assets 3D restaient encore visibles sur l’écran réel `Playlist archivée`.
  Les composants concernés ont maintenant été remplacés dans `FinalizedWorkspace`, l’action Maxi
  Brain locale et l’action Maxi Brain distante.
- [Rendu desktop 1109 × 700](qa/2026-12-14-finalized-icons/desktop.png) et
  [rendu mobile 390 × 844](qa/2026-12-14-finalized-icons/mobile.png) : coche Animate UI nue pour
  l’archivage et Upload Animate UI nu pour Maxi Brain. Aucun asset WebP, fond, bordure, box-shadow
  ou halo ne subsiste dans ces deux emplacements.
- Mesure DOM sur les deux viewports : 0 image dans les deux slots, 2 SVG Animate UI, fonds
  transparents et ombres `none`. Aucune erreur console ou `pageerror` pendant les captures.
- Les parcours ZIP puis écran final et Maxi Brain local passent dans Playwright. La mise en page,
  les textes, les boutons et l’animation d’export restent inchangés.

final result: passed

## 2026-12-13 — Animation du workflow d’export

- Statut produit : rendu final explicitement approuvé par l’utilisateur puis intégré aux parcours
  réels ZIP, PDF et Maxi Brain. La preview reste une démonstration isolée ; elle n’est pas une
  seconde implémentation.
- Raffinement final demandé après validation de la boucle : les tuiles teintées et tous les halos
  colorés des deux états terminaux ont été retirés. La [coche desktop](qa/2026-12-13-export-workflow/desktop-ready-clean.png),
  l’[alerte desktop](qa/2026-12-13-export-workflow/desktop-error-clean.png), la
  [coche mobile](qa/2026-12-13-export-workflow/mobile-ready-clean.png) et l’[alerte mobile](qa/2026-12-13-export-workflow/mobile-error-clean.png)
  sont des tracés Animate UI/Lucide nets, sans fond, bordure, ombre de boîte, halo de scène ou ombre
  colorée du trait.
- La [pellicule avant correction](qa/2026-12-13-export-workflow/filmstrip-before.png) montrait deux
  frames où le document et les cartes restaient visibles après l’arrivée de `Export ready`. Le
  [succès corrigé](qa/2026-12-13-export-workflow/filmstrip-after.png) et
  l’[erreur corrigée](qa/2026-12-13-export-workflow/error-filmstrip-after.png) retirent l’ancien objet
  synchroniquement avant de tracer l’icône, sans morphing de layout partagé. Les 24 frames inspectées
  et les captures finales ne produisent aucune erreur console ou `pageerror`. Le test responsive
  passe aux trois viewports.
- Source de vérité : spécification détaillée fournie dans le fichier texte joint. Le GIF ou visuel
  de référence mentionné n’était pas présent dans la pièce jointe ; le storyboard écrit, le langage
  Fluid Knowledge existant et les états métier réels ont donc guidé l’implémentation.
- Preview isolée : `?exportWorkflow=preview`, avec boucle 7 s, pause, vitesse, états manuels et
  simulation d’erreur. Cette route n’appelle aucun export ni connecteur métier.
- [Préparation desktop](qa/2026-12-13-export-workflow/desktop-preparing.png),
  [construction](qa/2026-12-13-export-workflow/desktop-building.png),
  [succès](qa/2026-12-13-export-workflow/desktop-ready.png),
  [erreur](qa/2026-12-13-export-workflow/desktop-error.png),
  [succès mobile](qa/2026-12-13-export-workflow/mobile-ready.png) et
  [mouvement réduit](qa/2026-12-13-export-workflow/desktop-reduced-motion.png).
- Le cadre de l’illustration reste stable entre les trois beats : 440 × 520–524 px sur desktop et
  342 × 500 px sur mobile. Aucun débordement horizontal, saut de layout, erreur console ou
  `pageerror` pendant les captures.
- [Parcours PDF réel](qa/2026-12-13-export-workflow/desktop-live-ready.png) : 33 fiches locales,
  progression indéterminée faute de métrique fiable, puis succès uniquement après création du
  fichier. Le reçu reste séparé et s’ouvre par une action explicite.
- La coche et le triangle d’alerte sont adaptés du registre officiel Animate UI et utilisent Motion
  déjà présent. Aucun nouveau runtime d’animation n’a été ajouté. Les timers sont réservés à la
  preview et nettoyés au démontage.
- Validation finale : 78 tests Playwright réussis et 51 ignorés selon le viewport, 9 tests de
  données, 4 tests de packaging Sites, 5 tests de frontière des secrets et build Vite réussis.

final result: passed

## 2026-12-13 — Icônes premium d’archivage et Maxi Brain

Statut : **superseded le 2026-12-14** par les icônes Animate UI nues documentées ci-dessus.

- Sources visuelles : les deux références d’icônes 3D brillantes et la capture annotée de l’écran
  `Playlist archivée` fournies dans la conversation. Les références fixent le niveau de matière et de
  finition ; la capture annotée fixe les deux emplacements à traiter.
- Deux assets locaux transparents ont été créés dans une seule famille visuelle : un médaillon de
  validation en verre émeraude et un envoi vers un plateau d’archive. Ils sont stockés en WebP
  512 × 512, à environ 30 Ko et 42 Ko, sans texte ni fond incorporé.
- [Rendu desktop](qa/2026-12-13-premium-icons/desktop.png) : viewport 1440 × 1024 px, capture pleine
  page 1440 × 1041 px, densité 1. Le médaillon occupe une boîte de 90 px et l’action Maxi Brain une
  boîte de 52 px.
- [Rendu mobile](qa/2026-12-13-premium-icons/mobile.png) : viewport 390 × 844 px, capture pleine page
  390 × 861 px, densité 1. Les boîtes descendent à 78 px et 48 px sans perte de silhouette ni collision avec le
  titre, les boutons, la navigation ou les bords de carte.
- L’exception 3D reste limitée à ces moments de confirmation et de destination privée. Les actions
  ordinaires conservent Radix afin d’éviter un retour au chrome de dashboard IA rejeté dans History.
  Aucune erreur `console` ou `pageerror` pendant les captures.
- Les parcours ciblés d’export ZIP/PDF, de reçu et d’envoi local Maxi Brain passent dans Playwright.
  La régression complète confirme 75 tests réussis et 51 ignorés selon le viewport.

final result: passed

## 2026-12-13 — History comme gestionnaire de documents

- Source visuelle de référence : captures utilisateur History, Wise, catégories d’interfaces Mobbin
  et tableau de bord GitBook jointes dans la conversation. La capture History primaire mesure
  1109 × 599 px. Les autres captures fixent le niveau de finition et non une copie de leur structure.
- Implémentation desktop : [vue normale](qa/2026-12-13-history-document-manager/desktop-default.png),
  [mode Modifier](qa/2026-12-13-history-document-manager/desktop-edit.png) et
  [menu contextuel](qa/2026-12-13-history-document-manager/desktop-menu.png), capturés à
  1109 × 599 CSS px et pixels, densité 1. État clair avec deux reçus locaux et session active masquée.
- Implémentation mobile : [mode Modifier](qa/2026-12-13-history-document-manager/mobile-edit.png),
  viewport et capture 390 × 844 px, densité 1.
- Comparaison pleine vue : la hiérarchie de la référence History est conservée, mais le gros bouton
  destructif permanent est remplacé conformément au dernier retour par un contrôle `Modifier`.
  Le langage visuel suit GitBook/Wise : blanc franc, bordures fines, ombre courte, typographie Geist
  nette et couleur sémantique limitée au statut et à la suppression.
- Comparaison ciblée : les icônes de document, crayon, sélection, menu et suppression viennent toutes
  de Radix et partagent poids, boîte et alignement optique. Le menu `…` tient dans la table sans
  masquer la ligne suivante. Sur mobile, les titres se tronquent sans déplacer le statut ni les actions.
- États et interactions testés : ouverture du reçu actif, limite à 30, vidage local, sélection simple
  et multiple, retrait en une action, menu de ligne, ZIP, PDF et Maxi Brain. La suite complète passe
  avec 75 tests réussis et 51 ignorés selon le viewport. Les quatre captures ne produisent aucune
  erreur console ou `pageerror`.
- Historique de comparaison : la première passe utilisait encore des tuiles vitrées et un bouton rouge
  permanent, rejetés comme trop « IA ». La passe actuelle remplace ces P1 par une surface documentaire
  plate, un mode édition explicite et un menu contextuel. Aucun P0, P1 ou P2 ne reste après capture.
- P3 accepté : le fond conserve une trace très légère du ruban Fluid Knowledge afin de ne pas rompre
  brutalement avec les autres écrans ; elle reste moins présente que les surfaces et le contenu.

final result: passed

## 2026-12-13 — History borné, icônes et réexport depuis le reçu

- Source visuelle de référence : trois captures fournies dans la conversation, couvrant l’écran
  d’export confirmé, la liste History et le reçu d’export. Le périmètre conserve le langage
  Fluid Knowledge existant et remplace les pictogrammes isolés par des tuiles d’icônes Radix.
- États implémentés : compteur `n / 30`, confirmation de vidage local, liste vide, reçu détaillé,
  téléchargement d’une nouvelle copie PDF ou ZIP, succès et erreur de réexport, responsive mobile.
- Garde-fou fonctionnel : le vidage et l’éviction FIFO ne touchent qu’à la clé locale
  `fluid-knowledge-history`. Ils n’appellent aucune route de suppression et ne modifient ni Maxi
  Brain, ni les sources, ni les résumés, notes ou téléchargements existants.
- Vérifications disponibles : build Vite, tests de données, packaging Sites, tests de frontière des
  secrets et `git diff --check` réussis. Le serveur local répond en HTTP 200 avec les changements HMR.
- Blocage QA visuelle : aucun navigateur intégré n’est exposé à la session (`agent.browsers.list()`
  retourne une liste vide). Aucune capture rendue ni comparaison côte à côte ne peut donc être
  produite sans autorisation de lancer Playwright localement.

final result: blocked

## 2026-11-29 — Défilement tactile sur téléphone

- Sur le build précédent, un geste partant de la miniature de l’accueil laissait la page à 180 px.
  Dans Review, le résumé absorbait 40 px et la page restait à 70 px jusqu’au relâchement du doigt.
- Le cadre mobile utilise `overflow-x: clip` et Review défile avec la page. En simulation tactile
  à 390 × 664 px, avant le relâchement, l’accueil passe de 180 à 293 px et Review de 70 à 175 px.
  Le test démarre sur la miniature et sur le texte. [Spécification CSS Overflow](https://drafts.csswg.org/css-overflow-3/#valdef-overflow-clip)
- Un geste latéral complet avance dans Review. Un geste interrompu revient à la carte active et
  **Annuler** rétablit la carte précédente. Le contrôle Chromium passe avec 65 tests réussis.
- Sur Vercel, le test tactile mesuré avant le relâchement passe de 180 à 285 px sur l’accueil et
  de 70 à 175 px dans Review. Le cadrage et l’ouverture de la fiche passent aussi dans WebKit.

## 2026-11-28 — Cartes sur iPhone

- La capture utilisateur jointe mesure 239 × 325 px. Le contrôle WebKit utilise un viewport
  de 390 × 844 px et une densité de 1. La [carte d’accueil](qa/2026-11-28-cartes-iphone/home-390.png)
  mesure 366 × 498 px. Elle a été [ramenée à 223 px de large](qa/2026-11-28-cartes-iphone/home-echelle-reference.png)
  pour comparer les retraits, le cadrage et la hiérarchie à la même échelle que la carte jointe.
- Le [rendu initial](qa/2026-11-28-cartes-iphone/home-avant-390.png) recadrait la miniature dans une
  colonne étroite. Sur la nouvelle carte, la source précède la miniature 8:5. Le titre Geist tient
  sur deux lignes, le résumé garde une teinte secondaire et les rubriques partagent une même ligne
  sous le séparateur. L’image reprend la miniature d’origine de Yusufa Sey et conserve son texte.
- La [même vidéo dans Review](qa/2026-11-28-cartes-iphone/review-exemple-390.png) a été vérifiée avec
  une analyse simulée en local. La [fiche de démonstration](qa/2026-11-28-cartes-iphone/review-390.png)
  garde le même cadre lorsque la miniature est indisponible. Une lecture longue défile à l’intérieur
  de la carte et laisse **Ouvrir la fiche** en dessous.
- Sur WebKit, le premier cadre calculé par la grille pouvait avoir une hauteur nulle. La composition
  en colonne réserve la hauteur de l’image à partir de sa largeur. Les contrôles passent à 320, 375,
  390 et 430 px. Sur le format 390 × 844, l’ouverture et la fermeture de la fiche, **Garder**,
  **Annuler** et le retour navigateur ont été rejoués.

final result: passed

## 2026-11-28 — Onglet flottant et fermeture dans la carte

- L’annotation utilisateur vise l’onglet actif, le trait sous les onglets et l’espace au-dessus de
  la carte latérale. Le [comparatif](qa/2026-11-28-reading-floating/comparatif.png) reprend la même
  fiche de démonstration en 1320 × 800 px. La carte et la colonne de lecture commencent à la même
  hauteur. L’onglet actif a un fond bleu pâle et la rangée d’onglets n’a plus de trait inférieur.
- Sur [ordinateur](qa/2026-11-28-reading-floating/desktop.png) et
  [tablette](qa/2026-11-28-reading-floating/tablette.png), le bouton est transparent et conserve
  ses 44 × 44 px. Le [survol](qa/2026-11-28-reading-floating/survol.png) vérifie que la croix devient
  bleue même au bord de la zone cliquable. Un clic à cet endroit ferme la fiche.
- Sur [mobile](qa/2026-11-28-reading-floating/mobile-lecture.png) et à
  [320 px](qa/2026-11-28-reading-floating/mobile-etroit-lecture.png), un espace en bas du résumé
  laisse le dernier paragraphe visible au-dessus du bouton flottant. La fermeture du
  [panneau mobile](qa/2026-11-28-reading-floating/mobile.png) permet de revenir à la lecture.
- Les onglets et les fermetures sont vérifiés aux quatre tailles. Une
  [conversation simulée](qa/2026-11-28-reading-floating/conversation.png) confirme que les réponses
  défilent et que les deux actions restent visibles. Aucune erreur de console pendant les captures.

final result: passed

## 2026-11-28 — Fiche de lecture épurée

- Les deux captures annotées par l’utilisateur fixent les retraits et les contrôles à affiner.
  La [comparaison avant / après](qa/2026-11-28-reading-cleanup/comparatif.png) reprend la troisième
  fiche de démonstration à 1320 × 800 px, densité 1, thème clair et mouvement réduit.
- Dans le [rendu ordinateur](qa/2026-11-28-reading-cleanup/desktop.png), le résumé commence sous
  les onglets compacts. Le bandeau de provenance et l’ancienne aide ont été retirés. Le titre
  **Espace de travail** utilise Geist et la couleur d’encre `#18191b`. Le X tient dans un bouton de
  44 px, et une seule aide contextuelle précède la question.
- Le panneau présente le champ **Question** avec une action bleue pour Gemini et une action neutre
  pour ChatGPT. Dans la [conversation longue](qa/2026-11-28-reading-cleanup/conversation.png), les
  réponses défilent au clavier et les deux actions conservent leur position en bas du panneau.
  L’arrivée d’une réponse amène la fin de l’échange dans la zone visible.
- [Tablette](qa/2026-11-28-reading-cleanup/tablette.png), [lecture mobile](qa/2026-11-28-reading-cleanup/mobile-lecture.png),
  [panneau mobile](qa/2026-11-28-reading-cleanup/mobile.png) et [320 px](qa/2026-11-28-reading-cleanup/mobile-etroit.png).
  Les deux actions sont visibles aux tailles capturées. Les onglets, la fermeture de la fiche et
  celle du panneau sont vérifiés sans erreur console. Le test de Note contrôle sa persistance côté
  serveur et sa reprise après fermeture.
- Les 63 tests UI passent, dont la sélection de texte, le geste horizontal, la Note et la
  conversation. Les réponses Gemini de la démo sont simulées.

final result: passed

## 2026-11-28 — Review, maquette 1 annotée

- La [maquette 1](qa/2026-11-28-review-image-1/reference.png) et le
  [rendu desktop](qa/2026-11-28-review-image-1/desktop.png) font 1487 × 1058 px. La capture Chromium
  utilise un viewport identique, une densité de 1, le thème clair et la première fiche prête pendant
  l’analyse. Le titre, le résumé et les points de l’exemple de comparaison sont des données de test.
  La miniature provient d’une vidéo publique de démonstration.
- Dans la [comparaison complète à 50 %](qa/2026-11-28-review-image-1/comparatif-complet.png) et le
  [détail de la fiche à 69 %](qa/2026-11-28-review-image-1/comparatif-fiche.png), la carte mesure
  1104 × 528 px contre environ 1100 × 526 px sur la maquette. La miniature couvre les 526 px de
  hauteur intérieure. Geist est chargée. Les deux titres, le résumé et les sections reprennent la
  hiérarchie de la maquette. La durée et l’icône qui précédait le lien ont été retirées selon les
  annotations. Les deux compteurs utilisent la même playlist.
- Le [premier rendu](qa/2026-11-28-review-image-1/comparatif-fiche-premier-rendu.png) sous-dimensionnait
  les boutons de décision devant la grande fiche. Ils mesurent maintenant 64 px de haut sur desktop.
  Le fond doux de Home donne le même ton à Review et les boutons reprennent le contraste bleu de
  la maquette. La seconde comparaison confirme l’alignement et les proportions.
- La [préparation](qa/2026-11-28-review-image-1/preparation.png) place le titre de la playlist
  et le message d’attente aux positions de la première fiche. Le test ouvre Review depuis Home
  pendant l’analyse, puis attend le résultat simulé à la même adresse.
- [Fiche longue](qa/2026-11-28-review-image-1/fiche-longue.png) et
  [fiche défilée](qa/2026-11-28-review-image-1/fiche-longue-defilee.png). Le contenu de 1151 px défile
  dans une zone de 438 px. La molette et la touche Fin atteignent les actions en bas. Le geste
  tactile simulé fait défiler le texte. La miniature, le lien et les décisions gardent leur position.
- [Tablette](qa/2026-11-28-review-image-1/tablette.png), [mobile](qa/2026-11-28-review-image-1/mobile.png)
  et [mobile étroit](qa/2026-11-28-review-image-1/mobile-etroit.png). La tablette garde deux colonnes.
  Le téléphone empile la miniature et la lecture. À 320 × 680, le défilement de la page donne accès
  aux décisions sous la carte. Aucun débordement horizontal aux dimensions testées.
- La vérification de la console a révélé un gestionnaire de sélection ignoré à l’ouverture du
  détail. Le gestionnaire a été retiré, et les tests du geste horizontal et de la sélection native
  passent. La console est sans erreur sur les captures. Les textes visibles de Home, Review,
  History, de la fiche ouverte et de Clés API utilisent Geist Variable.
- 63 tests UI, 5 tests de données, 4 tests de packaging et le build passent avec la fixture publique.
  L’analyse YouTube et le geste tactile sont simulés pour cette vérification.

final result: passed

## 2026-11-28 — Miniature pleine hauteur et retour navigateur

- [Comparaison de la fiche à 63 %](qa/2026-11-28-home-thumbnail/comparatif-apercu.png) à partir du
  rendu Home précédent et de la nouvelle capture à 1487 × 1058 px. La miniature passe de 341 × 192 px
  à 341 × 331 px et s’aligne sur le haut et le bas du contenu. Le cadrage reste centré.
- [État sans miniature](qa/2026-11-28-home-thumbnail/apercu-sans-miniature.png) sur la carte de
  démonstration 2 du croquis fourni. La zone neutre et le contenu sont alignés sur 283 px de haut.
- [Ordinateur](qa/2026-11-28-home-thumbnail/desktop.png), [tablette](qa/2026-11-28-home-thumbnail/tablette.png),
  [mobile](qa/2026-11-28-home-thumbnail/mobile.png) et [320 px](qa/2026-11-28-home-thumbnail/mobile-etroit.png)
  capturés dans Chromium. Les bords supérieur et inférieur coïncident aux quatre tailles. Le cadrage
  devient plus étroit sur téléphone. Aucun débordement horizontal ou erreur console.
- Retour et Suivant sont vérifiés entre Home, Review et History, depuis le menu et après analyse.
  Ils restaurent l’écran, la saisie et la carte en cours. Le drag de décision et Annuler passent
  leurs tests existants. Le geste physique sur trackpad reste à confirmer sur appareil.
- 60 tests UI, 5 tests de données, 4 tests de packaging et build passent avec la fixture publique.

final result: passed

## 2026-11-28 — Home vertical et accès par le logo

- [Référence de l’accueil vertical](qa/2026-11-28-home-logo/reference.png) et
  [rendu desktop](qa/2026-11-28-home-logo/desktop.png) en 1487 × 1058 px, viewport identique à
  densité 1. État Home clair, saisie vide, fiche publique et mouvement réduit.
- [Comparaison complète à 50 %](qa/2026-11-28-home-logo/comparatif-complet.png) et
  [comparaison du formulaire et de la fiche à 66 %](qa/2026-11-28-home-logo/comparatif-formulaire-apercu.png).
  Le titre Geist se répartit sur les mêmes deux lignes que la référence et le formulaire conserve
  sa surface et ses alignements. La fiche commence sous le formulaire et associe la miniature
  originale recadrée en 16:9 à gauche au titre et au contenu à droite. Le menu porte Review et
  History et le logo actif indique Home.
- Le [premier rendu](qa/2026-11-28-home-logo/desktop-premier-rendu.png) plaçait la fin de la fiche
  sous le premier écran desktop. Le groupement des points et actions dans la colonne de contenu
  ramène la carte à 440 px de haut. La preuve finale montre la fiche complète à 1487 × 1058.
  Aucun écart P0, P1 ou P2 restant sur le périmètre vérifié.
- [Tablette](qa/2026-11-28-home-logo/tablette.png), [mobile](qa/2026-11-28-home-logo/mobile.png) et
  [320 px](qa/2026-11-28-home-logo/mobile-etroit.png) dans Chromium. Le formulaire et le logo
  restent accessibles, la miniature est à gauche et le contenu à droite. Aucun débordement
  horizontal ni erreur console.
- Clic et clavier sur le logo vérifiés dans les tests. Le clic en mobile remonte au début de Home.
  L’état [après analyse](qa/2026-11-28-home-logo/desktop-apres-analyse.png) garde l’URL et la
  position du titre. Le [contour de focus](qa/2026-11-28-home-logo/desktop-erreur-focus.png) et
  le message de saisie sont visibles.
- Suite UI : 57 tests passent. Les 6 tests centrés sur Home et le build repassent après le dernier
  ajustement visuel. 5 tests de données et 4 de packaging passent. Traitement simulé en démo.

final result: passed

## 2026-11-28 — Home, hiérarchie de la maquette initiale

La source visuelle est la [première maquette 1](qa/2026-11-28-home-hierarchy/reference.png).
Le retour utilisateur demande de garder sa hiérarchie, une miniature visible et un parcours sur
le même accueil. La miniature du premier rendu intégré réduisait la largeur du titre. Le titre
et le résumé occupent de nouveau toute la largeur de l’aperçu et la miniature se trouve en bas.

- Source et [rendu desktop](qa/2026-11-28-home-hierarchy/desktop.png) en 1487 × 1058 px, viewport
  1487 × 1058 CSS px, densité 1, Home clair avec fixture publique et mouvement réduit.
- [Vue côte à côte à 50 %](qa/2026-11-28-home-hierarchy/comparatif-complet.png) et
  [détail du formulaire et de la fiche à 66 %](qa/2026-11-28-home-hierarchy/comparatif-formulaire-apercu.png).
  Le titre de la fiche reprend la largeur et le poids de la source. Le formulaire est à moins de
  5 px de son axe de référence. Geist Variable est bien chargée, la palette reste blanc nacré et
  bleu, et la miniature publique est nette dans son cadrage 16:9 de 144 × 81 px en desktop.
- [État après analyse](qa/2026-11-28-home-hierarchy/desktop-apres-analyse.png). Le résultat et son
  libellé apparaissent dans la même carte, à URL identique. Le haut du titre d’accueil reste à
  239 px. L’accès secondaire à Review est visible sous l’état prêt.
- [Tablette](qa/2026-11-28-home-hierarchy/tablette.png),
  [mobile](qa/2026-11-28-home-hierarchy/mobile.png),
  [aperçu mobile après défilement](qa/2026-11-28-home-hierarchy/mobile-apercu.png) et
  [320 px](qa/2026-11-28-home-hierarchy/mobile-etroit.png). Le formulaire précède la fiche et le
  bouton principal est visible au chargement. Aucun débordement horizontal ni erreur console.
- Écarts attendus : vignette ajoutée en bas, progression réelle de la session dans le menu et
  texte de démonstration dynamique. Aucun écart P0, P1 ou P2 dans le périmètre vérifié.
- 57 tests UI passent dont le test du résultat sur la même page pour les trois tailles. Build,
  5 tests de données et 4 tests de packaging passent. L’analyse utilise une réponse de démo.

final result: passed

## 2026-11-28 — Home, maquette 1 avec miniature

La maquette 1 a été retenue avec une miniature vidéo. La source visuelle ajustée est
[`qa/2026-11-28-home-dia/reference.png`](qa/2026-11-28-home-dia/reference.png). Les captures locales
sont sous `qa/2026-11-28-home-dia/`. L’état comparé montre Home en thème clair, champ vide,
mouvement réduit et fiche de démonstration. La miniature de test vient d’une
[vidéo publique YouTube](https://www.youtube.com/watch?v=M7lc1UVf-VE).

### Comparaison du rendu

- Source et rendu desktop : 1486 × 1059 px. Viewport : 1486 × 1059 CSS px, densité 1. Comparaison
  côte à côte [complète, à 50 %](qa/2026-11-28-home-dia/comparatif-complet.png) et
  [centrée sur le formulaire et l’aperçu, à 66 %](qa/2026-11-28-home-dia/comparatif-formulaire-apercu.png).
- Captures Chromium [desktop](qa/2026-11-28-home-dia/desktop.png),
  [tablette à 900 × 1024](qa/2026-11-28-home-dia/tablette.png),
  [mobile à 390 × 844](qa/2026-11-28-home-dia/mobile.png) et
  [mobile étroit à 320 × 640](qa/2026-11-28-home-dia/mobile-etroit.png), à densité 1.
- Typographie : Geist Variable est chargée dans les quatre vues. La hiérarchie et le retour à
  trois lignes du titre principal desktop correspondent à la maquette. Le titre court de la fiche
  tient sur une ligne en desktop et se répartit sur plusieurs lignes aux formats étroits.
- Espacement et surfaces : les deux colonnes et le bouton de 60 px correspondent à la composition.
  L’aperçu passe sous le formulaire sur tablette étroite et mobile, sans débordement horizontal.
  Un WebP local de 13 Ko porte la courbe de Home. Le bleu `#0969da` donne 5,19:1 avec le blanc
  du libellé du bouton.
- Images, icônes et contenu : la vignette source de 480 × 360 px est recadrée au centre dans une
  boîte 16:9 et porte un texte alternatif. Le résumé et les listes viennent des données de la fiche.
  L’état indisponible conserve le slot et les actions absentes ont un état explicite.

### Itérations et vérifications

- Premier rendu : une dépendance liée depuis le dépôt déclenchait un 403 de la police dans la
  démo isolée. Une copie autonome des dépendances rétablit Geist. Sur le
  [premier rendu avec Geist](qa/2026-11-28-home-dia/desktop-premier-rendu.png), le titre court de la
  fiche passait en deux lignes et le formulaire était plus petit que la cible. L’ajustement du
  titre, des retours à la ligne et de la hauteur des contrôles a rapproché les proportions. Les
  captures et comparatifs finaux ci-dessus montrent la correction.
- Écarts P3 acceptés : la progression réelle reste visible dans la navigation et la courbe descend
  un peu plus bas. Le texte d’exemple est celui de la fixture. Aucun écart P0, P1 ou P2 restant.
- La [capture du focus](qa/2026-11-28-home-dia/desktop-erreur-focus.png) confirme le contour de
  focus bleu de 2 px autour du champ, ainsi que l’erreur en français liée au champ. Analyse
  simulée, miniature correcte, ouverture de Review, navigation History et état image absente
  vérifiés. Aucune erreur console dans les quatre captures finales.
- 57 tests UI passent, 45 sont ignorés selon leur viewport. Les 6 tests ciblés Home repassent après
  l’ajustement final. Build, 5 tests de données et 4 tests de packaging réussis. Vérification
  effectuée dans Chromium, avec données et traitement de démonstration.

final result: passed

## 2026-11-15 — Test Review, carte unifiée sélectionnée

Source visual truth :
`image générée locale, non versionnée`, seconde direction choisie par
l'utilisateur. La source mesure 1487 × 1058 px.

### User overrides

- La progression existante `x sur y` et son pourcentage restent la seule progression affichée.
- Le bloc **Actions possibles** doit rester visible à côté de **À retenir**, sans ouvrir la fiche,
  et reprendre les actions de la source plutôt que les commandes de Review.
- Cette composition est un test réversible ; `?reviewLayout=legacy` restitue la composition desktop
  précédente sans modifier les données ni l'état de Review.

### Implementation

- Sur desktop, la miniature, le résumé et l'inspecteur forment une surface Review unifiée de 430 px.
  L'inspecteur contient **À retenir**, puis les actions concrètes extraites de la section
  `## Actions possibles` de la fiche. Les commandes de Review n'occupent plus ce second bloc.
- La ligne de décision reste sous la surface. `Garder` reçoit une légère matière bleue ; `Écarter`
  reste neutre et Undo tertiaire.
- La composition responsive existante est conservée sur tablette et mobile afin de ne pas dégrader
  les gestes, la densité et les zones tactiles déjà validées.
- La miniature authentique YouTube et les données dynamiques remplacent naturellement l'image et le
  texte de démonstration de la source.

### Comparison evidence

- Desktop final :
  `docs/audits/summariz-premium-refonte-2026-11-15/08-integrated-review-desktop.png`.
- Tablette et mobile : `09-integrated-review-tablet.png` et `10-integrated-review-mobile.png`.
- Comparaison complète : `11-source-vs-implementation.png`.
- Comparaison centrée sur la carte : `12-card-focused-comparison.png`.
- Validation avec les données réelles de la playlist 40 : `13-source-actions-desktop.png`. La carte
  active reprend fidèlement le message source « Pas d'action directe fiable extraite du transcript »
  au lieu d'afficher les commandes de Review.
- Viewport d'implémentation : 1440 × 1024 CSS px à device scale 1, Review par défaut et mouvement
  réduit pour stabiliser la capture. La comparaison complète normalise les deux rendus à 720 × 512.

### Findings and verification

- Aucun écart P0, P1 ou P2 après l'ajustement de la hauteur, l'espacement de la progression et le
  renommage du bloc d'actions.
- Écart P3 accepté : la carte implémentée commence légèrement plus haut et reste un peu plus compacte
  que la source afin de préserver l'en-tête et la progression actuels.
- Full responsive UI suite : 54 passed, 45 intentional viewport skips. Le nouveau contrôle couvre
  les actions de source sur desktop, tablette et mobile.
- Extraction de données : 3 tests passed, incluant les actions structurées, l'absence d'action fiable
  et l'absence complète de section sans fallback inventé.
- Production build : passed. Sites packaging : 4 passed. `git diff --check` : passed.
- Navigation Review → History → Review contrôlée sans erreur console.

Final result: passed.

## 2026-11-15 — Retrait Unicorn et retour au fond local

### Review finding

- Le rendu réellement publié contient un motif `Unicorn` répété sur toute la surface. La tarification
  officielle confirme que les publications du plan Free incluent le branding Unicorn.
- Deux captures publiées à 0 et 10 secondes sont presque identiques : l'animation native était trop
  faible pour être perceptible dans l'application.

### Resolution

- Le composant Unicorn, le Project ID embarqué et la dépendance `unicornstudio@2.6.0` sont supprimés.
- Le fond revient aux deux images locales déjà validées, avec animation CSS 26s/34s et parallaxe
  borné. Aucun réseau, runtime WebGL ou filigrane n'intervient désormais.
- `prefers-reduced-motion` conserve le plan principal statique et masque le plan secondaire.

### Verification

- Production build: passed. Les chunks `unicornStudio` et `model-renderer` ne sont plus émis ; seul
  l'asset WebP local hashé reste dans le bundle pour ce fond.
- Targeted background checks: 4 passed, 2 intentional viewport skips.
- Full responsive UI suite: 50 passed, 43 intentional viewport/environment skips.
- Sites packaging: 4 passed. `git diff --check`: passed.

## 2026-11-15 — Fond Unicorn Studio natif

Statut : retiré après revue utilisateur ; historique uniquement.

Source visual truth: `src/assets/summariz-pearl-ribbons.webp`, proposition 1 déjà validée. Source
runtime : scène Unicorn Studio `Summariz / Pearl Ribbons v1.0.0 LIVE`, projet publié
`DOqliqCw4h0BKDqgFIEK`, SDK 2.6.0.

### Unicorn creation

- L'asset approuvé a été importé dans Unicorn et sert directement de texture : aucune réinterprétation
  générative ni couche UI n'a été ajoutée.
- La scène de production utilise une seule passe à 75 % de résolution. Elle applique un morphing UV
  très léger, une dérive diagonale lente et un parallaxe souris borné, sans particules, rotation,
  couleur saturée, bloom ni effet décoratif supplémentaire.
- Les captures Unicorn à 0, 10, 20 et 30 secondes confirment une évolution continue, lente et
  perceptible. Les vues Desktop 1440 × 900, Tablet 768 × 1024 et Mobile 390 × 844 conservent le
  cadrage plein écran et le caractère blanc/nacré.
- Performance Unicorn : `Very Light`, coût effectif 0,3 avant aplatissement et 0,2 après aplatissement.

### Integration and fallbacks

- Le composant React officiel `unicornstudio@2.6.0` charge le projet publié en plein écran à
  `scale={0.75}` et 30 fps. Le canvas et tous ses descendants restent non interactifs.
- Le WebP local est présent dès le premier rendu, puis disparaît uniquement après `onLoad`. Il reste
  visible après `onError`, ce qui couvre les échecs réseau, SDK et WebGL.
- Le runtime se met en pause lorsque le document est masqué. `prefers-reduced-motion` empêche son
  montage, conserve le fallback statique et réagit aussi à une modification de préférence en direct.
- Les seuils de publication personnalisés 1121/761 ont déclenché deux fois l'erreur Unicorn
  `D.getPublishBreakpoints is not a function`. La publication finale utilise donc les breakpoints par
  défaut ; le shader garde un cadrage `cover` calculé à partir de chaque résolution réelle.
- Unicorn a confirmé `published: true` et `flatten: true`, mais a renvoyé `production: false` malgré
  la demande initiale. L'intégration utilise donc explicitement le mode non-CDN cohérent ; activer le
  cache CDN de production nécessitera une republication quand cette option sera disponible.

### Verification

- Production build: passed. Vite émet le SDK Unicorn dans un chunk séparé et conserve l'asset WebP
  hashé pour le fallback.
- Tests ciblés du fond : 4 passed, 2 viewport-specific skips. Ils couvrent desktop/tablette/mobile,
  l'identifiant de projet publié, le fallback décodé, l'absence d'interception pointeur et le
  démontage dynamique en mouvement réduit.
- Full responsive UI suite: 50 passed, 43 intentional viewport/environment skips. Le runtime publié
  a atteint l'état `ready` dans Chromium pendant la validation ; les tests restent compatibles avec
  le fallback afin de préserver le fonctionnement hors ligne.
- Sites packaging: 4 passed. Production build: passed avec `dist/client/index.html`,
  `dist/server/index.js` et `dist/.openai/hosting.json`.
- Revue visuelle locale interactive : le navigateur contrôlable de l'application n'était pas
  disponible dans cette session. Les captures Unicorn natives couvrent la scène seule ; une revue
  humaine de l'embed derrière l'interface complète reste recommandée sur le localhost 4177.

## 2026-11-14 — Fond ambiant nacré, proposition 1

Source visual truth: `src/assets/summariz-pearl-ribbons.webp`, conversion WebP sans perte de la
première proposition ImageGen explicitement choisie par l'utilisateur. Dimensions de la source :
1487 × 1058 px.

### Implementation

- Deux copies fixes et non interactives de la source couvrent le viewport derrière l'application.
  Le plan principal conserve la composition et le second, reflété et très atténué, ajoute une dérive
  presque imperceptible.
- Les cycles initiaux de 52 et 68 secondes paraissaient fixes lors de la revue utilisateur. Ils
  passent à 26 et 34 secondes avec une dérive plus ample mais contenue, complétée par un parallaxe
  souris borné à 9 px horizontalement et 6 px verticalement. Le fond reste blanc et discret.
- `prefers-reduced-motion` supprime les animations, conserve le plan principal statique et masque le
  plan secondaire.

### Verification and blocker

- Production build: passed. The selected WebP is emitted as a hashed build asset.
- Automated desktop, tablet and mobile checks confirm full-screen fixed positioning, disabled pointer
  events, decoded image dimensions, the 26-second primary animation and live pointer parallax. The
  reduced-motion desktop check confirms the static fallback. Four targeted checks passed; two
  viewport-specific cases were skipped as intended. The complete responsive suite reports 50 passed
  and 43 intentional project/viewport skips.
- Intended comparison viewport: 1440 × 1024, Review default state. No implementation screenshot or
  pixel-density comparison could be captured because browser discovery returned no controllable
  browser. Full-view and focused rendered comparisons therefore remain unavailable.

Final result: blocked.

## 2026-11-14 — Icônes Note & IA

Source visual truth: latest user-provided Note & IA screenshot and explicit request to improve the
icons without changing the panel structure.

### Implementation

- Generic magic-wand marks are replaced by the installed `SiGooglegemini` brand icon in the
  selection hint, empty conversation, assistant header and Gemini action.
- Autosave uses `CheckCircledIcon`; the transient saving state uses the existing rotating
  `ReloadIcon`. Conversation uses a restrained `ChatBubbleIcon`.
- Icon sizes, alignment, flex behavior, contrast and optical shadows are normalized. The empty-state
  Gemini mark gets one compact glass container while the primary button keeps a direct white mark.

### Verification and blocker

- Responsive Note/AI and Gemini flows pass their automated desktop, tablet and mobile checks.
- The in-app browser and Chrome are unavailable in this session, so a rendered screenshot comparison
  against the supplied reference remains blocked. Final result: blocked for visual QA only.

## 2026-11-14 — Clés API automatiques et identité Gemini

Source visual truth: latest user-provided API-key screenshot and explicit direction to remove the
configured/remove controls, keep Gemini, use its real library icon and clarify GPT/Claude plus the
separate-Google-project quota tip.

### Implementation

- The magic-wand mark is replaced with the `SiGooglegemini` brand icon from the installed React
  Icons library.
- Configure, Remove and Save actions are absent. A valid replacement is saved automatically after a
  short pause or blur; clearing the masked field calls the existing secure deletion route.
- Every field exposes a quiet inline state: add, typing, synchronizing, synchronized or check.
- Copy states that Gemini is the active Web provider. OpenAI (GPT) and Anthropic (Claude) are named
  as compatible future connectors, never as currently working choices.
- The quota tip recommends separate Google AI Studio projects and warns that keys in one project
  generally share quota.
- Secret values remain server-only; the browser receives only `configured` and renders a constant
  local mask.

### Verification and blocker

- Targeted interaction coverage verifies automatic replacement and deletion requests, absence of
  Configure/Remove/Save buttons, server-only secrets and the updated provider copy.
- Full responsive UI suite: 42 passed, 33 environment/viewport-specific cases skipped as intended.
- Secret-boundary suite: 5 passed, including the isolated macOS Keychain lifecycle.
- Production build and all 4 Sites packaging tests passed.
- Neither the in-app browser nor Chrome was available in this session. A browser-rendered comparison
  is still required before visual QA can pass.

## 2026-11-13 — Grille régulière et matériau unifié dans Clés API

Source visual truth: latest user-provided API-key dialog screenshot and explicit feedback that its
mixed card treatments and irregular alignment were visually unacceptable.

### Implementation

- The three provider-key cards now share one 132px minimum geometry, a 48px header row, a 12px gap
  and a 44px input row.
- Title and status share the first grid row; the description spans the full card width underneath,
  removing the former uneven text/status columns.
- Configured, unconfigured and removal states use illuminated green, neutral and red materials with
  identical 28px control height.
- The Google free-key callout, provider mark, inputs and both security/advice cards now reuse the
  same light hotspot, lower edge and short shadow as the rest of the interface.
- Copy, security behavior, password inputs and key-storage boundaries are unchanged.

### Verification and blocker

- The targeted desktop check passes and asserts three equal-height cards, three 44px inputs, radial
  and linear light layers plus visible shadows on the Google callout and key cards.
- Full responsive UI suite: 41 passed, 31 environment/viewport-specific cases skipped as intended.
- Production build: passed; playlist sync retained 33 summaries and 33 genuine thumbnails.
- Sites packaging tests: 4 passed.
- The in-app browser remains unavailable, so a rendered comparison against the user screenshot
  cannot be captured and visual QA remains blocked pending inspection in the running local preview.

## 2026-11-13 — Éclairage partagé par toutes les cartes

Source visual truth: latest user-provided Review screenshot and explicit direction to apply the
active-navigation light treatment to the remaining card surfaces.

### Implementation

- A dedicated card material uses the same off-center white hotspot and cool translucent base as the
  controls, with a wider diffusion and broader depth so cards do not look like oversized buttons.
- The material covers the Review card/deck, context cards, Home and History containers,
  completion/export cards, receipts, dialogs, API fields, Note & IA and assistant/AI responses.
- Card hover is limited to interactive export cards; static reading surfaces do not move.
- The genuine YouTube thumbnail remains unfiltered, unzoomed and visually separate from the glass
  material applied to the card body.

### Verification and blocker

Two targeted desktop checks pass. They assert radial and linear light layers, card-level shadows and
the expected backdrop blur on Review, context, Home, History and API-card surfaces. The complete
responsive run reports 41 passed and 31 intentional project/viewport skips; the production build and
four Sites packaging checks also pass. The in-app browser remains unavailable, so a rendered
comparison against the user screenshot cannot be captured and visual QA remains blocked pending
inspection in the running local preview.

## 2026-11-13 — Éclairage du bouton Review propagé aux contrôles

Source visual truth: user-provided crop of the active `Review` navigation button, showing a pale-blue
glass fill, restrained 6px radius, blue icon/text, bright upper light and short soft shadow.

### Implementation

- The selected-navigation material is now a shared token used by desktop navigation, mobile
  navigation and selected detail tabs.
- Neutral, blue and red button materials reuse the same off-center radial light over a vertical
  translucent gradient, with a denser lower edge and short shadow.
- Hover states move the light slightly, raise the control by one pixel and deepen the shadow without
  changing geometry or semantic color.
- The same construction now reaches API-key removal, History removal, excerpt close and mobile Note
  controls; thumbnail rendering and swipe feedback are unchanged.

### Verification and blocker

Five targeted checks pass across desktop, tablet and mobile, with four intentional scope skips. They
assert both radial and linear light layers, visible shadows, shared geometry and secondary-screen
coverage. The complete responsive run reports 41 passed and 31 intentional project/viewport skips;
the production build and four Sites packaging checks also pass. The in-app browser remains
unavailable, so a rendered same-state comparison against the user crop cannot be captured and visual
QA remains blocked pending inspection in the local preview.

## 2026-11-13 — Rayons resserrés et langage glass partagé

Source visual truth: latest explicit user direction to reduce button rounding and propagate the same
design treatment to the rest of the interface without changing information architecture or behavior.

### Implementation

- Decision controls moved from a full capsule to a 10px rounded rectangle.
- The global geometry scale is now 12px windows, 10px cards/actions, 8px panels, 6px controls and 5px
  nested controls. Pills remain limited to progress and status semantics.
- Neutral, blue-tinted and red-tinted glass tokens now cover active navigation, progress containers,
  context panels, forms, history/completion surfaces, dialogs, tabs, Note & IA and actions.
- Typography, layout, copy, genuine thumbnail behavior and swipe gradients are unchanged.

### Verification and blocker

Two targeted desktop checks pass: Review/context alignment plus shared glass geometry across Home and
the API-key dialog. They assert the 10px decision radius, 12px dialog/form radius, 10px context-card
radius, material gradients, backdrop blur and shadows. The complete responsive run reports 41 passed
and 31 intentional project/viewport skips. The in-app browser remains unavailable, so a new rendered
comparison cannot be captured; visual QA remains blocked pending inspection in the running local
preview.

## 2026-11-13 — Gradient noir directionnel du swipe

Source visual truth: latest explicit user direction to replace the largely uniform semantic tint
with a darker black-to-color gradient while preserving the direct-on-card layer.

### Implementation

- Right exit: black trailing edge progressing to saturated green at the right edge.
- Left exit: saturated red at the left edge progressing to black on the trailing right edge.
- The same layer is shared by the Review card and the open reading sheet; rest state and genuine
  thumbnail rendering remain unchanged.
- Automated direction test passed for both gradients, their opacity and the absence of a colored
  panel behind the card.

### QA blocker

The in-app browser runtime reported no available browser, so a current rendered screenshot could not
be captured and compared with the preceding implementation evidence. The CSS and interaction test
are verified, but this visual-only refinement still requires human inspection in the running local
preview before Product Design QA can mark the new state as passed.

## 2026-11-13 — iOS 27 Liquid Glass, teinte de swipe directe et miniatures sans zoom

Source visual truth: latest explicit user direction, supported by the supplied iOS 26/27 comparison
and checked against Apple's current official Human Interface Guidelines for Buttons and Materials,
plus the WWDC Liquid Glass guidance. The web treatment is a CSS approximation of the Apple material,
not a claim of native system refraction.

Implementation evidence:

- `../../docs/audits/summariz-premium-ui/ios27-liquid-controls/before-rest.png` and
  `after-rest.png`, controlled 1333 × 635 rest-state captures;
- `../../docs/audits/summariz-premium-ui/ios27-liquid-controls/compare-rest.png`, same-state controls
  comparison with the previous version on the left and revised version on the right;
- `../../docs/audits/summariz-premium-ui/ios27-liquid-controls/compare-swipe.png`, same-progress swipe
  comparison showing the removed underlay on the left and direct card tint on the right.

### Findings and fixes

- [P2, fixed] Decision controls were too flat. Keep, Discard and Undo now use translucent capsules,
  brighter upper specular light, a denser lower edge, backdrop blur, restrained depth and a short
  lift/press response. The material remains neutral so semantic color is reserved for the gesture.
- [P1, fixed] Swipe feedback appeared as a red or green panel behind the rotating card. Both panels
  were removed. A direction-aware layer now tints the complete card or reading sheet itself and
  follows swipe distance before the ease-in-out exit.
- [P2, fixed] A 1.36× transform magnified 4:3 `hqdefault` assets and exposed compression. The forced
  zoom and ratio branch were removed. Dynamic playlist cards request `maxresdefault` first and fall
  back to `hqdefault` only when the higher-resolution source fails.

### Required fidelity surfaces

- Typography, copy and information hierarchy: unchanged.
- Spacing/layout: card, context grid and responsive structure remain aligned.
- Colors/tokens: neutral glass at rest; semantic red/green exists only as a moving card layer.
- Image quality: no extra CSS magnification; authentic YouTube assets remain centered.
- Interaction: pointer, button and keyboard decisions keep identical outcomes and Undo behavior.

The comparisons show the affected rest and swipe states at the same viewport. Automated checks cover
both directions, the open sheet, the absence of underlays, glass tokens and the no-zoom fallback.
Complete Playwright result: 40 passed, 29 intentionally skipped by project/environment scope. No
actionable P0, P1 or P2 finding remains after this pass.

## 2026-11-13 — Surface de swipe étendue à toute la fiche

Source interaction truth: latest explicit user direction that the open reading card must accept a
left/right swipe wherever the pointer starts, whether the surface contains text or a control.

### Finding and fix

- [P1, fixed] The previous guard created dead zones over summary text, tabs, links, buttons and the
  Note & IA panel. Pointer tracking now begins from every descendant of the reading sheet. A simple
  click or normal typing is unchanged; after a horizontal lock, incidental selection is cleared and
  the nested click is suppressed so only the swipe decision fires. Vertical movement still wins and
  leaves the sheet open.

### Verification

- A real pointer path starting on rendered summary text keeps the card and advances.
- A real pointer path starting inside the Note textarea keeps the card and advances.
- A vertical drag over the same summary text does not decide.
- Note entry, autosave, tabs, Gemini selection flow, keyboard decisions and the original header swipe
  still pass.
- Complete Playwright result: 40 passed, 29 intentionally skipped by project/environment scope.

No resting visual surface changed, so a new static comparison would not expose this interaction fix.
The existing rotation/ease-in-out screenshots remain authoritative for motion appearance; pointer
tests provide the relevant evidence for hit-area coverage. No actionable P0, P1 or P2 finding remains.

## 2026-11-13 — Recadrage des miniatures YouTube 4:3

Historical record: this crop was implemented and verified at the time, but is superseded by the
newer no-zoom quality decision above. The 1.36× transform is no longer present in production code.

Source visual truth: user-provided inline crop showing a genuine YouTube thumbnail with black bars
embedded above and below its 16:9 artwork. The visible source crop is 473 × 431 pixels.

Implementation evidence:

- `../../docs/audits/summariz-premium-ui/thumbnail-crop/before.png`, controlled 4:3 reproduction at
  1333 × 635 pixels, CSS viewport 1333 × 635, device scale factor 1;
- `../../docs/audits/summariz-premium-ui/thumbnail-crop/after.png`, revised implementation at the same
  viewport and state;
- `../../docs/audits/summariz-premium-ui/thumbnail-crop/compare-before-after.png`, same-state full-view
  comparison with the uncropped state on the left and the centered crop on the right.

### Finding and fix

- [P2, fixed] `object-fit: cover` could not remove bars already baked into a 4:3 YouTube image when
  the desktop media slot was close to square. The image now detects a natural 4:3 ratio and applies
  an immediate centered 1.36× crop on desktop. The 16:9 content fills the slot without distortion;
  genuine 16:9 thumbnails and the mobile crop remain unchanged.

### Required fidelity surfaces

- Typography and copy: unchanged.
- Spacing and layout: card geometry, grid and actions are unchanged.
- Colors and tokens: unchanged; the black bars disappear because the source is cropped, not painted.
- Image quality: source pixels are preserved, centered and enlarged without stretching.
- Interaction: opening, dragging and keyboard decisions are unchanged.

The focused source crop and controlled full-card comparison are sufficient because this change only
affects embedded letterboxing. The complete Playwright run now reports 40 passed and 29 intentional
skips; the dedicated crop and responsive-thumbnail checks both pass. No actionable P0, P1 or P2
finding remains.

## 2026-11-13 — Liquid controls, uniform context grid and unified swipe motion

Source visual truth: user-provided inline Review screenshot, normalized through the same-state local
capture `../../docs/audits/summariz-premium-ui/liquid-grid/before.png` at 1333 × 635 pixels,
CSS viewport 1333 × 635, device scale factor 1.

Implementation evidence:

- `../../docs/audits/summariz-premium-ui/liquid-grid/after.png`, 1333 × 635 pixels;
- `../../docs/audits/summariz-premium-ui/liquid-grid/after-mobile.png`, 375 × 812 pixels;
- `../../docs/audits/summariz-premium-ui/liquid-grid/compare-before-after.png`, same-state side-by-side
  comparison (before left, after right).

### Findings and fixes

- [P2, fixed] The three-panel context rail extended below the Review actions. `Ensuite` was removed;
  `À retenir` and `Raccourcis` now form two equal rows whose combined height matches the card plus
  decision controls exactly.
- [P2, fixed] Resting decision controls were flat. They now use restrained neutral liquid glass:
  translucent gradient, backdrop blur, internal highlight and low elevation, without colored stroke.
- [P2, fixed] Context headings lacked a coherent icon treatment. Existing Radix `BookmarkIcon` and
  `LightningBoltIcon` now use the same compact neutral glass container; no dependency was added.
- [P1, fixed] Arrow keys were inactive in the open sheet and its exit lacked the Review card's
  rotation. ArrowLeft/ArrowRight now trigger the guarded decision flow with translation, ±7° rotation
  and the same ease-in-out acceleration family as pointer swipes.

### Required fidelity surfaces

- Typography: unchanged Geist hierarchy and wrapping; no regression visible in the comparison.
- Spacing/layout: context rail and Review column align at 472px; the two context rows are equal.
- Colors/tokens: neutral glass at rest, temporary semantic red/green only after a decision.
- Image quality: genuine thumbnail behavior and centered crop are unchanged.
- Copy/content: `Ensuite` is intentionally removed; `À retenir` and shortcut labels are unchanged.

Focused regions were not split into separate files because the full 1333 × 635 comparison keeps the
buttons, context rail, icons and vertical alignment readable at original resolution. Automated checks
also assert the two equal panel heights, rail/Review alignment, glass properties and keyboard rotation.

No actionable P0, P1 or P2 finding remains. Physical Safari/iOS touch remains a release check.
Current Playwright result: 39 passed, 27 intentionally skipped by project/environment scope.

## 2026-11-13 — Editorial card follow-up

The user's latest review supersedes the initial 16:9 media slot and always-colored decision buttons:

- the authentic thumbnail again occupies the full media region, with a centered `cover` crop on
  desktop and mobile;
- clicking any non-control area of the card opens the full sheet; dragging still decides without
  opening it;
- Keep and Discard are neutral at rest and have no colored stroke. Activation briefly fills the
  selected button green or red, then returns it to neutral;
- decorative action keycaps and the keyboard pictogram were removed while ArrowLeft, ArrowRight and
  Command/Ctrl+Z remain active;
- colored panel-edge accents were removed; structural borders use the neutral system line.

Current browser evidence:

- `../../docs/audits/summariz-premium-ui/after-feedback/review-1440.png`;
- `../../docs/audits/summariz-premium-ui/after-feedback/review-375.png`.

The responsive acceptance test verifies full-height/full-width media geometry, card-body opening,
green/red activation frames, drag suppression and horizontal overflow at all target widths.

### Keyboard and open-sheet decision follow-up

- Enter opens the active Review card on desktop, tablet and mobile layouts.
- A deliberate horizontal gesture in the open sheet keeps or discards, closes the sheet and advances;
  the real pointer path is covered on desktop and the mobile layout.
- The first pass excluded Note & IA, form fields, tabs, buttons, links and selectable text. The latest
  validated interaction supersedes that restriction: the gesture can start anywhere in the sheet.
  Simple clicks and typing remain active; vertical movement keeps scrolling, while a deliberate
  horizontal lock clears incidental selection and suppresses the nested click.
- Buttons, Review arrows and Undo remain complete alternatives.
- Current Playwright result after this interaction pass: 37 passed, 23 intentionally skipped by
  project/environment scope.

## 2026-11-13 — Initial premium Review and conversational AI

The premium pass keeps the approved Fluid Knowledge structure while correcting the highest-impact
Review and detail issues found in a fresh browser audit:

- genuine thumbnails initially used a measured 16:9 frame; the editorial follow-up above supersedes
  that media treatment;
- the Review card is shorter and more balanced on desktop, while title, excerpt and action remain
  visible on 320px and 375px mobile widths;
- Discard and Keep initially used persistent semantic red and green; the follow-up above limits
  color to temporary decision feedback;
- Undo remains in the decision row on mobile. `À retenir`, `Raccourcis` and `Ensuite` were initially
  restored at small widths; the latest grid pass intentionally removes `Ensuite` everywhere;
- Geist Sans and Geist Mono are bundled locally, with the Apple system stack as fallback;
- Note & IA is now a persistent multi-turn Gemini conversation. Follow-ups send bounded recent
  history to the server, while copy, add-to-Note, retry and ChatGPT continuation remain available.

### Browser evidence

- Full audit: `../../docs/audits/summariz-premium-ui/AUDIT.md`.
- Before captures: `../../docs/audits/summariz-premium-ui/before/`.
- After captures: `../../docs/audits/summariz-premium-ui/after/`.
- Side-by-side comparisons: `../../docs/audits/summariz-premium-ui/compare-review-1440.png` and
  `../../docs/audits/summariz-premium-ui/compare-review-375.png`.
- Audited widths: 320, 375, 768, 1024 and 1440 CSS pixels in Chromium.

No P0, P1 or P2 issue remains in the audited Chromium Review and conversation surfaces. Physical
iPhone/iPad touch interruption, Safari rendering and screen-reader traversal remain release checks;
browser screenshots do not establish full WCAG or hardware compatibility.

### Verification for this pass

- Responsive Playwright suite: 31 passed, 20 intentionally skipped by project/environment scope.
- Real pointer drag: Keep, Discard, Undo and no accidental thumbnail opening passed.
- Two-turn Gemini mock: prior history reached the server, persisted per video and remained reusable
  by Note and ChatGPT continuation.
- Production build, Sites packaging (4 tests) and secret boundary suite (5 tests): passed.
- Python deep-dive entrypoint: Black check, Ruff and Python 3.11 byte-compilation passed.
- No horizontal overflow at the five target widths; media fill geometry checked programmatically.

Result for the 2026-11-13 Chromium acceptance scope: **passed**.

## 2026-11-08 — Apple × Unslop refinement

Direction approved by the user: preserve Fluid Knowledge and its Apple character while applying the
light-slop polish method from [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop)
(CC BY 4.0).

- Product: review long YouTube knowledge cards quickly without losing the full source, notes or AI
  follow-up.
- Character: calm, exact, quietly editorial.
- World: paper notes beside a video screen.
- Moment: the genuine YouTube thumbnail carries the visual richness; the surrounding chrome stays
  neutral.
- Signature: the left/right review decision and its matching keyboard keycap.

Implemented passes: 4px-based navigation rhythm; ink-neutral light ramp; blue limited to active
navigation and primary actions; semantic green/red; system/SF-first typography with 500–600 weights;
sentence-case meta labels; reduced shadows; 6–16px nested radii; flatter contextual panels; removal
of loud marketing-style badge treatments; and `YouTube · synthèse` in place of technical local-copy.
The existing icon family, section order, responsive layout, real thumbnails and swipe behavior were
preserved.

The in-app browser was unavailable during this pass. Build, Sites packaging and secret-boundary
tests pass, but no new same-state screenshot was accepted. Visual comparison for this refinement is
therefore still blocked and must not be inferred from the build alone.

- Source visual truth: `docs/assets/web-v1-fluid-knowledge-review-mobile.png`
- Implementation: `prototypes/fluid-knowledge-web/`
- Local preview: `http://127.0.0.1:4175/`
- Dataset: local playlist 32, 33 current long Markdown summaries from `output/videos/playlist-32/`
- Assets: 33 genuine YouTube thumbnails; no generated or approximated fallback
- States: responsive Review card, complete long-summary sheet, persistent Note and contextual AI

## Captured evidence

- Desktop Review: `qa/playlist-32/desktop-review.png`, `1440 x 1024` pixels, CSS viewport `1440 x 1024`, device scale factor `1`.
- Desktop long summary: `qa/playlist-32/desktop-long-summary.png`, `1440 x 1024` pixels, CSS viewport `1440 x 1024`, device scale factor `1`.
- Mobile Review: `qa/playlist-32/mobile-review.png`, `786 x 1704` pixels, CSS viewport `393 x 852`, device scale factor `2`.
- Mobile long summary: `qa/playlist-32/mobile-long-summary.png`, `786 x 1704` pixels, CSS viewport `393 x 852`, device scale factor `2`.
- Normalized source: `qa/source-fluid-knowledge-mobile-normalized.png`, resized from `852 x 1846` to `786 x 1704` with Lanczos scaling.
- Source comparison: `qa/playlist-32/compare-source-vs-mobile-review.png`.

The Review and long-summary captures above remain the accepted evidence for the selected visual
direction. The completion, export, active-History, Note, contextual-AI, Clés API and 2026-11-08
long-playlist batch extensions have automated responsive coverage but no accepted browser capture:
the Codex in-app Browser reported that no browser surface was available. Their visual comparison is
therefore blocked rather than inferred from build output.

The normalized source and implementation were reviewed side by side. The final UI preserves the selected hierarchy—identity, Review context, progress, dominant card, Keep/Discard decisions, Undo and bottom navigation—while using the real playlist 32 content.

The 2026-11-08 radius pass replaces the oversized 24–28px rounding on desktop cards and dialogs
with a restrained scale: 18px outer windows, 12–16px nested panels and 8–10px controls. Circles and
true status pills remain unchanged. Build and interaction coverage pass, but a new same-state browser
capture is unavailable, so visual fidelity for this pass remains blocked rather than inferred.

## Findings

No actionable P0, P1 or P2 issue remains on the previously captured Review and detail surfaces.
Visual P0/P1/P2 assessment of completion, History, Note/AI, Clés API and quota recovery remains
blocked until a browser capture can be opened and compared.

- [P3] The prototype bundles the 33 long summaries and Markdown renderer in the main JavaScript chunk. Production should lazy-load each full summary when its sheet opens.
- [P3] Duration and channel metadata are absent from the current Markdown source, so the UI intentionally omits them instead of inventing values.
- [P3, historical] The blurred extension and later inset 16:9 slot are both superseded. The current
  media region uses the authentic thumbnail as a centered full-bleed crop.

## Required fidelity surfaces

- Typography: compact Apple-like hierarchy with responsive system/Inter typography; long titles wrap on desktop and clamp safely on mobile.
- Layout rhythm: desktop uses a navigation rail, central review card and context panel; mobile keeps the card, decisions, Undo and bottom navigation visible in the first viewport.
- Visual tokens: off-white canvas, elevated white cards, blue navigation and neutral decision
  buttons match the selected Fluid Knowledge direction; green/red appear only during confirmation.
- Asset fidelity: all 33 entries use their genuine YouTube thumbnail. A neutral “Miniature indisponible” state is used if a genuine asset later fails; no synthetic thumbnail is generated.
- Content fidelity: the card excerpt and “À retenir” points are extracted from each current Markdown summary. “Ouvrir la fiche” renders the complete Markdown and names the exact local source file.
- Responsive behavior: no horizontal overflow at desktop, tablet or mobile test widths. The
  long-summary sheet is scrollable, keeps the Note beside the reading column on desktop/tablet and
  exposes Note & IA as a bottom sheet on mobile.

## Focused interaction evidence

- Swipe/drag supports right to keep and left to discard, with explicit buttons as accessible alternatives.
- Keyboard arrows trigger the same decisions; Command/Ctrl+Z restores the latest decision.
- The Review flow advances to the next real playlist entry and updates progress from 1/33.
- The long-summary sheet exposes the complete structured summary, a persistent per-video Note and
  an honest transcript placeholder linked to the exact YouTube source.
- Selecting summary text feeds a bounded Gemini request; the simulated response can be copied or
  explicitly added to the Note. The ChatGPT fallback copies its context before opening the official
  site.
- Clés API is reachable from desktop, tablet and mobile chrome; it exposes two password fields,
  Google free-key guidance and a quota-recovery route without echoing secrets.

## Verification

- Responsive interaction suite: 26 tests passed and 16 environment-specific cases skipped. ZIP,
  PDF, Maxi Brain, contextual Gemini, Keychain-backed key status, quota recovery and foreign-origin
  rejection are exercised on desktop; navigation, Review, Clés API, persistent Note, detail,
  active History and creation of a new playlist job are exercised across the configured viewports.
- Secret-storage suite: 5 tests passed, including a real isolated macOS Keychain save/read/remove
  cycle, a legacy `.env` migration and a clean child-process environment boundary. Fake test keys
  are removed after each run. Two request-guard tests cover loopback-only access and mandatory
  same-origin mutations.
- Sites packaging suite: 4 tests passed.
- Production build: passed.
- Restrained-radius regression run: production build passed; 26 responsive interaction tests passed
  and 16 environment-specific cases skipped.
- Console and page errors during captures: none.
- Horizontal overflow: none at `1440`, `900` or `393` CSS pixels.
- Thumbnail sync: 33 summaries and 33 genuine YouTube thumbnails.

final result: blocked
