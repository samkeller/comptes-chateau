# Project

Suivi des tâches identifiées par l'agent IA — hors-scope du travail en cours.
Ce fichier est maintenu par l'agent ; le développeur valide et déplace.

<!-- If you are an agent, feel very welcome to update this file and put anything you thinks is relevant here !! -->

<em>[TODO.md spec & Kanban Board](https://bit.ly/3fCwKfM)</em>

### Todo

- [ ] [HIGH] Compte lié et opérations miroir (zone très sensible : écrire d'abord des tests qui figent le comportement actuel de `AccountLineService.save`, `checkBatch` et `delete` sur les virements). Constat (22/12/2026) : `save()` crée le miroir sans regarder si l'opération existe déjà dans l'autre compte, d'où un doublon ; le miroir reprend aussi `isChecked` et `dateValeur`, donc naît « vérifié » sans relevé de l'autre compte. Vaut pour l'ajout ou la modification depuis le carnet. À trancher avec le développeur : (1) si une opération correspond en face, la lier, demander ou créer quand même ; (2) laisser ou non le miroir « à vérifier ». Ensuite seulement, proposer le compte lié dans `MissingOperationsDialog` (import du relevé)
- [ ] Nettoyer les notes de test de la base de dev (ex. notes 19 et 34 contenant des items dupliqués / &nbsp; issus des anciens essais)
- [ ] [LOW] Notifications : pousser les nouvelles notifications en temps réel via le flux SSE existant (`/events/stream`) plutôt qu'au chargement de l'accueil
- [ ] [LOW] Aligner l'espacement des autres formulaires à `FloatLabel` sur la règle de docs/front/DESIGN.md (section Dialogues) : `KanbanTaskDialogForm` (`gap-8 mt-8`), `StockProductFields` et `StockLotEditor` (`gap-4` + `pt-2`). Vérifier aussi le débordement des `InputNumber` en ligne flex (ajouter `min-w-0` au `FloatLabel` et `inputClassName="w-full"`)
- [ ] [MEDIUM] AccountBook et AccountChecks : affichage en cartes sur mobile. useResponsiveDataTable masque l'en-tête, donc le tri, les filtres et « tout sélectionner » : choisir d'abord où les replacer — suite du todo « useResponsiveDataTable dans toutes les datatables »
- [ ] [MEDIUM] AccountLineService.save accepte un posteId appartenant à un autre compte : l'opération sort alors des totaux de budget. Le vérifier côté serveur (création, modification, dépenses récurrentes)
- [ ] [HIGH] Sidebar : faire intervenir un vrai UX designer pour valider ou reprendre la navigation multi-comptes actuelle (accordéon, sections, placement). L'implémentation technique est en place, mais le design mérite un œil professionnel — maquettes à produire et valider
 
### In Progress

- [ ]
 
### Review

- [ ]

### Done ✓

- [x] [MEDIUM] Utiliser runInTransaction (node/src/utils/transaction.ts) aussi dans StockUnitService, StockEntryService et KanbanBoardService : même motif que NatureService / AccountLineService — effort faible → fait. Ajoute afterCommit (utils/transaction.ts) : l'XP n'est plus annoncée à l'écran si la transaction est annulée
- [x] [MEDIUM] Import CSV Banque Postale (react/src/pages/accountChecks/BanquePostaleCsvImport.tsx) : pour une opération bancaire sans ligne correspondante dans l'app, proposer de créer la ligne directement depuis l'import, avec un libellé saisi via l'autocomplete existant (react/src/pages/accountBook/atoms/OperationLabelAutocomplete.tsx, qui préremplit aussi nature et poste). Motivation : le rapprochement de déc. 2026 a montré des opérations bancaires jamais saisies (Magasin U du 02/12, Nissena, Bane Lao), invisibles tant qu'on ne compare pas les soldes à la main → fait : bouton « Absentes de l'application (n) » après l'import. La ligne créée est vérifiée et rattachée au relevé ; les opérations déjà pointées à la main (même montant, ± 2 jours) sont écartées
- [x] [LOW] Graphiques Chart.js (ex. `BudgetDonut.tsx`) : couleurs en hexadécimal en dur (`#1e293b`, `#94a3b8`, `#f1f5f9`). Les lire depuis les variables du thème (`getComputedStyle(document.documentElement).getPropertyValue("--surface-card")`) pour rester alignées avec `docs/front/DESIGN.md` → fait pour BudgetDonut via getThemeColor (colorUtils). Le TODO « re-render au survol » du fichier est retiré : vérifié en navigateur, le canvas n'est pas recréé au survol
- [x] Distinguer visuellement les boutons « code inline » et « bloc de code » dans MarkdownToolbar.tsx (même icône) → fait : « {} » pour le bloc, « </> » pour le code inline
- [x] [LOW] Notifications : purger périodiquement `notification` / `notification_dismissal` (> 30 jours) dans le cron nocturne → fait dans le cron nocturne, après la sauvegarde. Couvre aussi l'entrée « Purger notification_dismissal » de TODO.md
- [x] [MEDIUM] Utiliser runInTransaction (node/src/utils/transaction.ts) dans NatureService, PosteService, AccountLineService et BanquePostaleService : ils ouvrent une transaction via this.manager.transaction / AppDataSource.transaction, ce qui produirait un SAVEPOINT non supporté par pg-mem s'ils étaient appelés depuis une transaction existante — effort faible → fait. Corrige aussi un bug : l'XP d'une opération était écrite hors de la transaction, donc conservée même si l'enregistrement échouait
- [x] [MEDIUM] Suppressions sans confirmation : tâche Kanban (`KanbanTaskDialog.deleteTask`, supprime aussi ses commentaires), commentaire Kanban (`KanbanCommentSection.handleDelete`), ligne de budget (`BudgetItemsTable.deleteLine`). Ajouter un `confirmDialog({ ...DELETE_CONFIRMATION, … })` comme ailleurs (voir docs/front/DESIGN.md, section Dialogues) → fait, confirmation ajoutée aux trois endroits
- [x] Lint à zéro erreur sur node / react / shared (branche fix-lint) : react-hooks/set-state-in-effect, react-refresh/only-export-components (hooks de contexte et utilitaires de priorité extraits dans leurs propres fichiers), no-explicit-any de JobExecutionLogService
