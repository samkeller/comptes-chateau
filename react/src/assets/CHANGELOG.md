<!--
    Ceci est un fichier changelog à mettre à jour à chaque livraison.
    Standard: [keepachangelog.com](https://keepachangelog.com/en/1.1.0/)

-->


## [1.0.0 - 02/08/2026]

### Added
- Dashboard compte - Sélecteur custom pour les temporalités de balance 
- Changelog dynamique dans la page d'accueil

### Fixes
- Custom markdown renderer (wrapper) pour que ce soit plus zoli & adapté à lara-dark-teal


## [1.0.1 - 03/08/2026]

### Added
- Ajout des fréquences hebdomadaires, annuelles & trimestrielles pour les dépenses récurrentes
- Affichage de la fréquence dans le tableau /budget

### Fixes
- Correction de la distance de date de la prochaine activation dans /budget


## [1.1.1 - 03/08/2026]

### Added
- Système d'xp quand on fait des actions de création.
- Page "Automatisations" posant les premières briques de pattern matching dans l'application
- Ajout d'un dojo & de petites images rigolotes (j'adore l'humour)

## [1.1.2 - 11/08/2026]
### Added
- Sprites nécessaires

### Fixes
- Affichages mobiles (dialogues, titres, etc)

## [1.1.3 - 11/08/2026]
### Added
- Système XP backend pour les opérations validées, les créations d'opérations, les règles de catégorisation et les dépenses récurrentes

## [1.1.4 - 12/08/2026]
### Added
- Autocompletion/auto-remplissage à la création d'une opération

## [1.1.5 - 14/08/2026]
### Added
- Ajout auto-backup quotidien google drive.

## [1.1.5b - 15/08/2026]
### Added
- Add docker build pour pg_dump

## [1.1.6 - 15/08/2026]
### Fixes
- Correction de la méthode de normalisation des libellés pour les règles de catégorisation (accentuation, ponctuation, espaces multiples, etc). Ce changement a obligé de redémarrer la table de 0 (heureusement, l'xp gagnée reste gagnée).

## [1.1.7 - 19/08/2026]
### Added
- Ajout de reward xp pour la création (10) et la complétion (40) des tâches kanban

### Fixes
- Fix kanban display on mobile & améliorations lisibilité diverses

## [1.1.8 - 20/08/2026]
### Fixes
- Routes multiples & secures

## [1.2.0 - 27/08/2026]
### Added
- Chocostocks module
- Adding fine history tracking for future data analytics

## [1.2.1 - 03/09/2026]
### Fixes
- Fix cron /recurring-expenses qui ne calculait pas correctement les prochaines occurrences des dépenses récurrentes (le 31 septembre n'est pas une date 🤓 )

## [1.2.2 - 06/09/2026]
### Added
- Chocostocks v2 o/ - Le module est fonctionnel

## [1.2.3 - 10/09/2026]
### Added
- Import CSV Banque Postale V2 avec stockage en base - On ne perdra plus jamais un historique !

## [1.2.4 - 11/09/2026]
### Added
- Fix forecast & forecast3M pour prendre en compte les opérations récurrentes

### Suppression
- Forecast définitif

## [1.2.5 - 12/09/2026]

### Added
- Ajouté le nouveau module ! /notes

### Fixes
- Affichage plus simple des tâches /kanban (nombre de commentaires, moins de fioritures, etc) - Mobile & desktop

## [1.2.6 - 21/10/2026]

### Added
- Notes façon Google Keep : enregistrement automatique, titre ou contenu suffisant, checklists markdown (- [ ]) utilisables partout et cochables directement depuis la liste des notes.
- Scan rapide mobile des produits en stock : code-barres, suggestions Open Food Facts, lieu mémorisé et ajout de plusieurs exemplaires.

### Changed
- Les notes n'ont plus de type (texte / checklist) : tout est du markdown ; les anciennes checklists sont converties automatiquement.
- Un seul moteur markdown (TipTap) pour l'édition et l'affichage ; suppression de react-markdown et remark-gfm.
- Écran des stocks unifié : ajout, modification et gestion des exemplaires depuis une page et un dialogue communs.

## [1.2.7 - 02/11/2026]

### Added
- Log des gains d'xp en db
- Ecran leaderboard : déplacement des classements XP, affichage des barèmes de ce qui rapporte de l'xp, ajout d'un "log" des derniers gains d'xp (nouvelle table db ?)

### Changes
- /automatisations ne contient plus de leaderboard

## [1.2.8 - 23/11/2026]

### Added
- Ajout d'une description sur les stock items

## [1.2.9 - 11/12/2026]

### Added
- Saisie d'une opération repensée : montant en premier, bouton ± pour passer d'une dépense à une recette, rappel « Dépense / Recette de X € » sous le champ
- Accueil : les comptes avec des opérations à vérifier sont affichés en tête, avec un bouton « Réessayer » si les soldes ne se chargent pas
- Dashboard : sélecteur de mois dans la carte Dépenses, appliqué aussi aux dépenses par poste

### Changes
- Interface harmonisée : boutons d'action, confirmations de suppression et couleurs communs à toutes les pages
- Header mobile plus compact, menu latéral identique sur mobile et desktop, page courante mise en évidence

### Fixes
- Dupliquer une opération ouvre bien la copie et rapporte de l'xp
- Montant d'une dépense récurrente qui recouvrait le libellé « Actif » sur mobile
- Accents manquants dans plusieurs libellés


## [1.2.10 - 15/12/2026]

### Added
- Import d'un relevé : les opérations jamais saisies dans l'application sont listées et peuvent être ajoutées directement, déjà vérifiées ; un bouton reprend le libellé du relevé

### Changes
- Éditeur de texte : les boutons « code » et « bloc de code » n'ont plus la même icône
- Les notifications ne sont plus rechargées à chaque changement de page
- Sur mobile, les tableaux de configuration, budget, dépenses récurrentes, automatisations, historique des stocks et gains d'xp s'affichent en cartes
- Le compteur de la cloche n'affiche que les notifications pas encore vues ; ouvrir le panneau les marque comme vues, sans les ignorer

### Fixes
- Supprimer une tâche, un commentaire ou une ligne de budget demande maintenant une confirmation
- L'xp d'une opération n'est plus gagnée si son enregistrement échoue
- Le poste et la nature se préremplissent aussi pour les opérations dont le libellé contient un accent
- Un libellé repris d'un autre compte ne reprend plus le poste de cet autre compte


## [1.2.11 - 22/12/2026]

### Changes
- Notifications : le repère « nouvelle » s'efface au survol de chaque notification

### Fixes
- Dashboard : si le solde ne se charge pas, un message et un bouton « Réessayer » remplacent le chargement sans fin


## [1.2.12 - 24/12/2026]

### Added
- Lignes de budget : la dépense moyenne réelle de chaque poste sur 12 mois s'affiche à côté du montant prévu, en rouge avec une flèche montante si le poste dépense nettement plus, en vert avec une flèche descendante s'il dépense nettement moins
- Lignes de budget : les postes qui dépensent régulièrement sans budget apparaissent dans le tableau, avec un bouton pour créer leur ligne déjà préremplie

### Changes
- Lignes de budget : l'ajout et la modification se font dans une fenêtre, avec le même champ de montant que les opérations (bouton ± et rappel du sens saisi) et la moyenne réelle du poste choisi

### Fixes
- Dashboard : le budget de chaque poste compte enfin les lignes de budget de dépense ; il n'inclut plus les recettes prévues et ramène les dépenses récurrentes annuelles, trimestrielles ou hebdomadaires à leur montant mensuel

## [1.3.0 - 31/12/2026]

### Added
- Opérations : les filtres de dates passent en mode plage (du… au…) pour filtrer sur une période, avec possibilité de filtrer sur un seul jour (bouton « Aujourd'hui »)
- Opérations : export CSV avec filtres actifs (« Exporter ») ou sans filtres (« Tout exporter »), noms de fichiers différenciés
- Opérations : filtre montant par plage min/max, les deux facultatifs
- Dépenses récurrentes : possibilité de sauter la prochaine occurrence (l'opération a déjà été saisie manuellement)
- PWA : le bouton retour du mobile ferme les dialogues ouverts au lieu de quitter la page

### Fixes
- Export CSV : ajout de la ligne d'en-têtes de colonnes, manquante jusqu'ici
- Calendrier : espacement entre le mois et l'année dans l'en-tête du sélecteur de date

## [1.5.0 - 01/01/2027]

### Added
- Gestion des comptes : création, modification et suppression de comptes depuis la page Configuration
- Comptes partagés : invitez d'autres utilisateurs comme membres d'un même compte
- Contrôle d'accès : chaque utilisateur ne voit que les comptes dont il est membre
- Suppression sécurisée : résumé des données impactées et confirmation par saisie du nom
- Import Banque Postale : vérification d'accès au compte avant import
- Notifications filtrées par comptes accessibles
- Scénario de démo « accounts-demo » pour la base de développement (3 utilisateurs, 3 comptes, 6 mois d'opérations)
- Navigation restructurée : comptes en accordéon dans le menu latéral, section Outils collapsible, Configuration ancrée en bas
- Postes déplacés sous chaque compte dans la navigation (au lieu de Configuration)
- Automatisations (catégorisation) désormais filtrées par compte


## [1.4.0 - 31/12/2026]

### Added
- Nouvelle page Seerr : suivi des demandes de films et séries (statut, affiche, date de mise à jour)
- Webhook Seerr : l'état des demandes se met à jour automatiquement depuis Seerr
- Notifications push : activez la cloche sur la page Seerr pour être prévenu quand un film ou une série est disponible
- Préférences push par utilisateur : choisissez quels types de notifications recevoir
- Import initial : script pour récupérer les demandes existantes depuis Seerr
- Préparation de la progression des téléchargements (données reçues depuis le homelab)
- Nouvelle page Réglages : profil (avatar, niveau) et notifications push regroupés, séparés de la configuration du compte
- Sélection d'avatar repensée : grille compacte avec indication visuelle de l'avatar actif


## [1.4.1 - 02/01/2027]

### Added
- Page Seerr : « Action requise » signale un téléchargement bloqué dans Radarr ou Sonarr, avec le message d'erreur

### Fixes
- Page Seerr : la progression s'affiche dès que le téléchargement démarre, y compris pour les séries déjà disponibles en partie
- Page Seerr : un téléchargement terminé affiche « Téléchargé, en attente de rangement » au lieu de « 100 % — 00:00:00 restant »
- Webhook Seerr : le bouton « Test » de Seerr fonctionne
