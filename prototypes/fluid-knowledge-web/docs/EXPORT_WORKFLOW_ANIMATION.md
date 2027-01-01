# Summariz — Export Workflow Animation

Classification : **Feedback → Success → Export Completion** · **Motion → Micro-interactions → Workflow Animation**.

## Contrat

- Événement : choix d’un format d’export après la Review.
- Départ : cartes gardées, format choisi, aucun fichier disponible.
- Arrivée : fichier généré ou dépôt Maxi Brain confirmé, reçu durable disponible.
- Message porté par le mouvement : les connaissances sont collectées, assemblées dans un document,
  puis seulement déclarées prêtes quand le moteur a terminé.
- Technique : React + Motion déjà présent dans le projet ; SVG natifs pour le document et les cartes.
  Aucun runtime graphique supplémentaire.

## Storyboard

| Beat | Trigger | Start → end | Purpose | Duration/curve rationale | Input/interrupt | Reduced motion | Owner |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `export-preparing` | démarrage réel ou 0 ms en démo | document translucide apparaît, lignes se dessinent | rendre visible la collecte | entrée 300 ms, flottement lent réservé à l’attente | un second clic export est bloqué | document statique, lignes complètes | `ExportWorkflowAnimation` |
| `export-building` | moteur passé en génération | cartes apparaissent derrière puis convergent, lignes se remplissent | montrer l’assemblage causal | ressort amorti, stagger 90 ms | progression réelle si disponible, sinon barre indéterminée | cartes et document passent directement à leur état final | `ExportWorkflowAnimation` |
| `export-success` | fichier créé ou dépôt confirmé | document disparaît, coche nue se trace sans tuile | distinguer génération et simple attente | ressort court puis tracé Animate UI 600 ms | état maintenu jusqu’à `Voir le reçu` | fondu court, coche complète | `ExportWorkflowAnimation` |
| `export-error` | exception réelle | triangle d’alerte nu se trace, action Réessayer | préserver la récupération et les données | tracé court sans boucle | relance explicite seulement | fondu court | `ExportWorkflowAnimation` |
| `demo-loop` | preview uniquement | preparing → building → success → preparing | démonstration produit sans effet métier | timeline 0 / 1500 / 4600 / 6500 / 7000 ms | pause disponible | états lisibles, déplacements supprimés | `ExportWorkflowPreview` |

## États et API

`idle`, `preparing`, `processing`, `success`, `error`, `cancelled`. Le composant accepte `progress`
uniquement quand le moteur possède une mesure réelle. Une valeur absente produit une barre
indéterminée et aucun faux pourcentage.

Les paramètres réutilisables sont : `mode`, `status`, `progress`, `cardCount`, `format`, `fileName`,
`message`, `onDownload`, `onRetry`, `onContinue`, `onDismiss` et `demoPlaying`.

## Dépendances et source de la coche

- React 19 et Motion déjà installés.
- Icônes fonctionnelles Radix existantes.
- `Check` adapté du registre officiel Animate UI Lucide Check, conservé localement sous
  `src/components/animate-ui/icons/check.jsx`. L’API utilisée déclenche le tracé automatiquement avec
  `animate` et le rejoue au survol avec `animateOnHover`.
- `TriangleAlert` adapté du registre officiel Animate UI Lucide Triangle Alert avec la même API
  locale. Les deux états terminaux restent sans tuile, fond, bordure ou ombre de boîte.
- Aucune dépendance Shadcn ou Animate UI complète ajoutée : le projet n’utilise pas Shadcn et la
  version actuelle du runtime Animate UI impose une génération Motion différente de celle installée.

## Conditions d’utilisation

- `mode="demo"` ne lance jamais d’export ni de téléchargement.
- `mode="live"` reçoit uniquement les états du moteur réel.
- Le succès reste visible jusqu’à l’action explicite qui ouvre le reçu.
- Le passage vers un état terminal ne conserve aucune frame de l’ancien document : document et
  cartes sont retirés ensemble avant le tracé de l’icône. Succès et erreur n’utilisent ni halo
  coloré, ni ombre de trait, ni morphing de layout partagé.
- Les timers de démonstration sont nettoyés au démontage.
- `prefers-reduced-motion` retire déplacements, rotations et pulsations tout en gardant les états.

