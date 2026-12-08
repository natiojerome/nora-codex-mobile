# Navigation, en-têtes desktop et pages de prompts

## État constaté
Fichiers est ajouté après les groupes des deux menus. Les en-têtes empilent
retour, navigation des capacités, recherche et filtres. Les routes /prompts
existent mais conservent un fond de conversation et imposent un overlay.

## Périmètre et plan
1. Insérer l’action Fichiers dans Ton espace des menus mobile et desktop.
2. À partir de 1100 px uniquement, aligner retour et titre puis réorganiser
les barres de recherche/filtres en lignes adaptatives compactes. Conserver les
libellés accessibles, les actions et les retours à la ligne sans rognage.
3. Afficher bibliothèque, création, modification et aperçu des prompts dans
le contenu de leur page. Garder les prompts rapides du composeur en dialog.

## Contrats et erreurs
Routes et API de préférences inchangées ; portée profil/conversation et révisions
conservées. Sauvegarde avec validation nom/contenu, échec sans perte du formulaire,
conflit de révision conservant les saisies. Aucun envoi ni création de conversation
lors de la gestion. Fil et brouillon conservés au retour et après rechargement.
Retour bibliothèque vers son origine ; éditeur vers bibliothèque, même en accès
direct sans historique. Fermer un autre dialog sur une page prompts y reste.

## Réception
Comparer avant/après les géométries d’en-têtes mobiles à 320, 390 et 768 px.
Contrôler les en-têtes desktop à 1100, 1280, 1440 et 1920 px, champs/filtres
fonctionnels et noms longs. Fichiers sous Ton espace dans les deux menus.
Pages prompts directes/rechargées dans un navigateur sans stockage local,
création/modification/suppression/activation/insertion et retour sans envoi.
Captures avec contenu rempli ; auto-revue et contrôles du dépôt avant publication.
