---
name: design-parcours
description: "Concevoir un parcours et ses états à partir d’un objectif utilisateur et de capacités réellement raccordées."
---

# Concevoir un parcours

Entrées : objectif, utilisateurs, écrans d’entrée/sortie, contraintes et direction produit validée.

1. Décrire le chemin utile, son action principale et la preuve visible de réussite. Relier chaque action au service ou à l’effet local existant ; signaler une capacité manquante.
2. Prévoir contenu rempli, vide, chargement, validation, refus et résultat inconnu. Après perte de réponse, une vue de vérification ne doit pas inviter à créer un doublon.
3. Définir navigation, retour, annulation et conservation du brouillon. Une conversation reste la même lorsqu’on ouvre ses réglages ou prompts.
4. Décrire focus initial, accès clavier, libellés accessibles et retour du focus après fermeture d’un dialog. Prévoir les messages d’erreur au point d’action.
5. Éprouver le scénario sur petit écran, avec clavier et texte long ; séparer les arbitrages produit manquants des choix de présentation résolubles.

Livrer séquence d’écrans/états, interactions, données requises et critères de réception. Ne pas remplacer une direction déjà validée sans demande. L’implémentation appartient à Lin ; un parcours dessiné ne prouve pas qu’il fonctionne.
