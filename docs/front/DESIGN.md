# Design de l'interface

Règles visuelles et d'interaction du front. Chaque section donne la règle et renvoie au code de référence : le détail vit dans la JSDoc, pas ici.

## Contexte

- **Utilisateurs sur Android** (Samsung) : pas de survol, cibles tactiles d'au moins 40px, ne pas optimiser pour iOS.
- **Thème sombre uniquement** : PrimeReact v10 `lara-dark-teal` + Tailwind v4.
- **Un seul axe de scroll** : le contenu défile verticalement dans `<main>` ([PageTemplate](../../react/src/pages/PageTemplate.tsx)), jamais horizontalement. Piège connu : un champ en `flex-1` garde `min-width: auto` et déborde (voir [PrimereactOverrides.css](../../react/src/assets/styles/PrimereactOverrides.css)).
- **Organisation des composants** : [atomic-design.md](atomic-design.md).

## Couleurs

Les couleurs viennent des variables du thème PrimeReact, exposées à Tailwind dans le bloc `@theme` de [index.css](../../react/src/assets/index.css).
**Une classe de couleur n'existe que si sa variable `--color-*` y est déclarée** : sinon elle est ignorée sans erreur.

| Besoin | Classe |
|---|---|
| Texte secondaire (aide, date, unité) | `text-muted-color` |
| Bordure discrète | `border-surface` |
| Fond, texte ou bordure neutre plus marqué | `surface-{0..900}` |
| Marque (accent, focus, survol) | `primary`, `primary-{50..900}` |
| Solde négatif, dépassement, erreur | `error` |
| Solde faible, alerte | `warn` |
| Solde positif, validé, terminé | `success` |
| Information | `info` |

Dans un `style` ou un `pt` PrimeReact : `var(--color-error)`, `var(--surface-card)`…

**L'échelle `surface` est inversée** : `surface-0` est la plus sombre, `surface-900` le blanc (`gray` de Tailwind à l'envers). `surface-50` = fond des cartes, `surface-100` = fond de page.

**À ne pas utiliser** : palettes Tailwind brutes (`slate-*`, `gray-*`, `red-*`…), variables de palette PrimeReact pour un état (`var(--red-400)`), couleurs en dur dans les CSS.

**Exceptions décoratives** : médailles et « level up » XP, drapeaux de priorité Kanban, couleurs des postes et natures (saisies par l'utilisateur), couleurs des postes dans les graphiques.

**Graphiques Chart.js** : le canvas ne lit pas les classes. Lire la variable du thème avec `getThemeColor("--surface-card")` ([colorUtils](../../react/src/utils/colorUtils.ts)).

## Boutons

| Contexte | Composant | Règle |
|---|---|---|
| Action répétée : modifier, supprimer, ajouter, valider, annuler | `EditButton`, `DeleteButton`, `AddButton`, `ConfirmButton`, `CancelButton` ([ActionButtons](../../react/src/components/atoms/actions/ActionButtons.tsx)) | Icône seule de 40px, `dense` (24px, zone tactile de 40px) dans les zones serrées. Préciser `label` selon le contexte (« Supprimer la tâche ») |
| Pied de dialogue | `CancelButton` + `ConfirmButton`, avec `showLabel` | Libellés « Annuler » puis « Ajouter » (création) ou « Enregistrer » (édition) |
| Action de page qui est une action du catalogue (« Ajouter une dépense », « Valider (3) ») | Bouton nommé avec `showLabel` et `label` précisé | Action primaire de l'écran. Les classes de mise en page (grille, marge, ordre) vont sur un élément parent |
| Autre action de page ou de barre d'outils | `Button` PrimeReact avec libellé | Une seule action primaire (pleine) par écran, les autres en `outlined severity="secondary"` |
| Action unique (envoyer, scanner, naviguer…) | `Button` PrimeReact | `text rounded`, `aria-label` obligatoire sur une icône seule |
| Bascule ou filtre | `Button` PrimeReact | `outlined` inactif, plein actif, `aria-pressed` |

Les boutons nommés ont une **API fermée** (`onClick`, `disabled`, `loading`, `label`, `showLabel`, `dense`) : l'icône, la couleur et la taille découlent de l'action. Un nouveau besoin s'ajoute dans le composant, pas au point d'appel.
Un bouton icône seule n'affiche son infobulle que sur un appareil à souris : sur écran tactile, son sens ne doit pas en dépendre.

## Dialogues

- **Taille** : toujours [AppDialog](../../react/src/components/atoms/primereact/dialog/AppDialog.tsx) avec `size` (`sm` | `md` | `lg` | `xl`), jamais de largeur ad hoc. Sur mobile, le dialogue garde une marge pour rester identifiable.
- **Formulaire à `FloatLabel`** : champs empilés en `flex flex-col gap-8 pt-5`. Un libellé flottant remonte à 20px au-dessus de son champ : `pt-5` évite qu'il soit coupé en haut du dialogue, `gap-8` laisse 12px entre un champ et le libellé suivant. Deux champs côte à côte : `grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-2` (empilés sur mobile, où les libellés ne tiennent pas). Exemple : [AddAccountLineDialog](../../react/src/pages/accountBook/AddAccountLineDialog.tsx).
- **Confirmation de suppression** : étaler [DELETE_CONFIRMATION](../../react/src/components/atoms/primereact/dialog/deleteConfirmation.ts) dans `confirmDialog` ou `<ConfirmDialog>`. Il fixe les libellés « Supprimer / Annuler » (la locale afficherait « Oui / Non »), le bouton danger et le focus sur « Annuler ». Titre : « Supprimer la note », « Supprimer le lieu »…

## Tableaux

Les `DataTable` doivent passer en cartes empilées sur mobile via [useResponsiveDataTable](../../react/src/components/atoms/primereact/datatable/useResponsiveDataTable.ts).
Le hook masque l'en-tête sur mobile, donc le tri, les filtres en ligne et la case « tout sélectionner » : prévoir un équivalent avant de l'appliquer à un tableau qui en dépend (`AccountBook`, `AccountChecks`). `MonthlyPosteTable` reste une grille défilante : on y compare les mois entre eux.
