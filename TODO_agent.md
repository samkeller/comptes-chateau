# Project

Suivi des tâches identifiées par l'agent IA — hors-scope du travail en cours.
Ce fichier est maintenu par l'agent ; le développeur valide et déplace.

<!-- If you are an agent, feel very welcome to update this file and put anything you thinks is relevant here !! -->

<em>[TODO.md spec & Kanban Board](https://bit.ly/3fCwKfM)</em>

### Todo

- [ ] Nettoyer les notes de test de la base de dev (ex. notes 19 et 34 contenant des items dupliqués / &nbsp; issus des anciens essais)
- [ ] Distinguer visuellement les boutons « code inline » et « bloc de code » dans MarkdownToolbar.tsx (même icône)
- [ ] [MEDIUM] Utiliser runInTransaction (node/src/utils/transaction.ts) dans NatureService, PosteService, AccountLineService et BanquePostaleService : ils ouvrent une transaction via this.manager.transaction / AppDataSource.transaction, ce qui produirait un SAVEPOINT non supporté par pg-mem s'ils étaient appelés depuis une transaction existante — effort faible
- [ ] [MEDIUM] Import CSV Banque Postale (react/src/pages/accountChecks/BanquePostaleCsvImport.tsx) : pour une opération bancaire sans ligne correspondante dans l'app, proposer de créer la ligne directement depuis l'import, avec un libellé saisi via l'autocomplete existant (react/src/pages/accountBook/atoms/OperationLabelAutocomplete.tsx, qui préremplit aussi nature et poste). Motivation : le rapprochement de déc. 2026 a montré des opérations bancaires jamais saisies (Magasin U du 02/12, Nissena, Bane Lao), invisibles tant qu'on ne compare pas les soldes à la main
- [ ] [LOW] Notifications : pousser les nouvelles notifications en temps réel via le flux SSE existant (`/events/stream`) plutôt qu'au chargement de l'accueil
- [ ] [LOW] Notifications : purger périodiquement `notification` / `notification_dismissal` (> 30 jours) dans le cron nocturne
 
### In Progress

- [ ]
 
### Review

- [x] Lint à zéro erreur sur node / react / shared (branche fix-lint) : react-hooks/set-state-in-effect, react-refresh/only-export-components (hooks de contexte et utilitaires de priorité extraits dans leurs propres fichiers), no-explicit-any de JobExecutionLogService

### Done ✓

- [ ]

