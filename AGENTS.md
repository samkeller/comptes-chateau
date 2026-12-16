# Consignes pour les agents

## Règle du boy scout

Laisse chaque fichier que tu touches plus propre que tu ne l'as trouvé : nommage, typage, petites simplifications, imports inutilisés. Ces retouches restent locales aux fichiers déjà concernés par la tâche. Supprime systématiquement le code mort que tu croises, sauf mention contraire dans la demande ou dans un commentaire du code : composants, fichiers, exports ou fonctions jamais importés, classes CSS sans usage, branches inatteignables, code commenté.

## Hors périmètre

Ce qui dépasse un nettoyage local (refacto transverse, bug sans rapport, dette identifiée) va dans [TODO_agent.md](TODO_agent.md), pas dans la tâche en cours.

## Changelog

Chaque PR complète [CHANGELOG.md](react/src/assets/CHANGELOG.md), affiché dans l'application : une ligne par changement visible, en français, écrite pour l'utilisateur. La CI le vérifie ; le label `sans-changelog` dispense une PR sans effet visible.
