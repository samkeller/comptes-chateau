# Project

Project Description

<em>[TODO.md spec & Kanban Board](https://bit.ly/3fCwKfM)</em>

### Todo


- [ ] Ajouter les actions clavier (touche entrée pour valider, echap pour annuler) de manière uniforme dans toute l'application, par exemple via les boutons de `ActionButtons.tsx`.  
- [ ] Ajouter cache frontend (kanban, stocks, accountLines) - données qui changent peu ou batch quotidien. (node-cache obsolète ???)  
- [ ] Cache des notifications côté serveur (courte durée) : chaque GET /notifications recalcule `DashboardService.getOverview` pour tous les comptes (+ stocks, jobs). Côté front c'est réglé : la cloche garde ses données 60 s (`notificationStore.ts`). Peu gênant tant qu'il y a peu d'utilisateurs.  
- [ ] [MEDIUM] Utiliser `useResponsiveDataTable` dans les datatables restantes : `MonthlyPosteTable`, `AccountBook` et `AccountChecks` (pour ces deux dernières, voir TODO_agent.md)
- [ ] [LOW] Ajout Ctrl+Click sur liens pour qu'ils s'ouvrent dans un nouvel onglet (recherche react router)
- [ ] [LOW] /shared - simplifier les exports pour permettre de n'importe que le type voulu et non pas tout depuis '@chocosous/shared' (nécessaire ?) 
- [ ] [MEDIUM] Ajouter graphique d'ensoillement pour visualiser le temps qui avance et que le soleil progresse
- [ ] [LOW] Ajouter des évènements/un calendrier simple
- [ ] [LOW][BUG] Il n'y a pas de raisons qu'un utilisateur ne puisse pas supprimer une note que quelqu'un d'autre a créé ? Surtout qu'on n'affiche jamais dans l'app l'utilisateur créateur, etc.
- [ ] [LOW] Pgdump -> Faire un fichier de dump dont qu'on est capable de remettre facilement en place depuis la pg dump cli
- [ ] [MEDIUM] Enregistrer le solde courant de chaque compte en nocturne afin d'afficher des graphiques de l'évolution des différents soldes dans le temps (pourrait être calculé également mais bon) - Quelles autres statistiques ou data serait-il intéressant de logger chaque nuit pour en faire de belles datavisualisations ?
- [ ] [LOW] Quelles tables/data ne sont jamais utilisés ou affichées dans l'app ? Se poser la question de leur pertinence de les y intégrer et comment.
- [ ] [MEDIUM] Ajouter le style custom des scrollbars sur chrome (déjà implémenté de manière générique sur firefox)

### In Progress

- [ ] Gestion d'erreurs centralisés (AppError back -> catchés par Interceptors.ts -> Supprimer tous les catchs() front inutiles - le back envoie les messages d'erreurs)  
- [ ] Mettre à plat la création d'opérations / accountLines (back). L'xp de la validation unitaire est gérée pour une opération existante (`AccountLineService.applySaveXp`).  
- [ ] Ajouter dans les formulaires des indications claires sur les données étant obligatoires/facultatives (mettre en valeur les lignes obligatoires). Cf FloatLabel. `RequiredMark` existe et sert déjà dans une partie des formulaires : harmoniser les autres  

### Done ✓

- [x] Factoriser les boutons répétés (Supprimer, Modifier, Ajouter, Valider, Annuler) dans `components/atoms/actions/ActionButtons.tsx`  
- [x] [LOW] Repasser les icones liées à un input en IconField > InputIcon  
- [x] [LOW] Fixtures back : factories maison dans `node/src/db/fixtures` (tests + scénarios de dev via `npm run seed`)  
- [x] Factoriser accountLineNatureDropdown & accountLinePosteDropdown -> Régler les contrats API id vs objet complet -> Repasser tous les dropdowns "nature" (DropdownProps) & "postes" (DropdownProps & accountId)  
- [x] Auto-backup  
- [x] Sécuriser ++++ les opérations "miroirs" entre plusieurs comptes. (test unitaires CRUD, impacts modifications, suppression, etc, Ajouter confirm spécifique quand impacts cascade)  
- [x] Refaire écran :accountId/budget/overview en clarifiant les recettes et les dépenses et avec un graphique plus clair que ce long tableau ()  
- [x] [Mobile] - Le formulaire de création/modification d'une opération ne permet pas les valeurs négatives (android)  
- [x] Ajouter "se rappeler du device" pour n'avoir à se logger que tous les 60 jours
- [x] [MEDIUM] Ecran leaderboard - Déplacer les classements XP, afficher les barèmes de ce qui rapporte de l'xp, ajouter un "log" des dernier gains d'xp (new table db ?)  
- [x] [MEDIUM] Fixer une fois dans toute l'application la taille des dialogues en fonction de la taille de l'écran. -> `AppDialog` (`size` : sm | md | lg | xl)
- [x] [LOW] /npm run lint renvoie des erreurs à corriger

