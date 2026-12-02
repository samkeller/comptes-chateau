# Couleurs

L'application est en thème sombre uniquement (PrimeReact v10 `lara-dark-teal`).
Les couleurs viennent des variables CSS du thème PrimeReact, exposées à Tailwind dans le bloc `@theme` de [index.css](../../react/src/assets/index.css).

**Règle : une classe de couleur Tailwind n'existe que si sa variable `--color-*` est déclarée dans `@theme`.**
`text-primary-600` ne produit rien tant que `--color-primary-600` n'y figure pas, même si PrimeReact définit `--primary-600`. Aucune erreur n'est signalée : la classe est simplement ignorée.

## Quelle classe utiliser

| Besoin | Classe | Exemple |
|---|---|---|
| Texte secondaire (aide, date, unité, compteur) | `text-muted-color` | `<span className="text-sm text-muted-color">` |
| Bordure discrète (carte, séparateur) | `border-surface` | `border border-surface` |
| Fond, texte ou bordure neutre plus marqué | `surface-{0..900}` | `bg-surface-50/50`, `text-surface-700` |
| Couleur de marque (accent, focus, survol) | `primary`, `primary-{50..900}` | `hover:border-primary/60` |
| Solde négatif, dépassement, erreur, champ obligatoire | `error` | `text-error` |
| Solde faible, alerte | `warn` | `text-warn` |
| Solde positif, validé, terminé | `success` | `text-success` |
| Information | `info` | `text-info` |
| Texte sur un fond d'état plein | `{état}-contrast` | `bg-error text-error-contrast` |

Dans un `style` ou un `pt` PrimeReact, on utilise la variable : `var(--color-error)`, `var(--surface-card)`.

## L'échelle `surface` est inversée

En thème sombre, `surface-0` est la valeur **la plus sombre** et `surface-900` est le blanc. C'est l'échelle `gray` de Tailwind à l'envers :

| `surface-` | 0 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| équivalent `gray-` | 900 | 800 | 700 | 600 | 500 | 400 | 300 | 200 | 100 | 50 | blanc |

`surface-50` correspond au fond des cartes (`--surface-card`) et `surface-100` au fond de page.
Pour un texte, plus le chiffre est élevé, plus il est clair.

## À ne pas utiliser

- **Les palettes Tailwind brutes** (`slate-*`, `gray-*`, `red-*`, `green-*`, `teal-*`…) : elles court-circuitent le thème. Utiliser l'équivalent du tableau ci-dessus.
- **Les variables de palette PrimeReact** (`var(--red-400)`, `var(--green-500)`…) pour exprimer un état : utiliser `var(--color-error)` et ses équivalents.
- **Les couleurs en dur** (`#1e293b`) dans les CSS : utiliser `var(--surface-card)`, `var(--surface-border)`, etc.

## Exceptions assumées

Ces couleurs sont décoratives et restent explicites :

- **Gamification** : médailles du podium XP (or, argent, bronze) et effet « level up » dans [XpPodiumPlayer](../../react/src/pages/xpLeaderboard/atoms/XpPodiumPlayer.tsx) et [ConnectedUserCard](../../react/src/components/layout/ConnectedUserCard.tsx).
- **Drapeaux de priorité Kanban** dans [priorityUtils](../../react/src/pages/kanban/atoms/priorityUtils.ts).
- **Couleurs des postes et natures** : saisies par l'utilisateur, appliquées en `style`.
- **Graphiques Chart.js** : le canvas ne lit pas les classes ; les couleurs y sont des valeurs hexadécimales.
