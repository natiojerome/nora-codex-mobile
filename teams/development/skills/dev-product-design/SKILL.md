---
name: dev-product-design
description: "Spécifier parcours, composants et états visuels avant leur implémentation."
---

# Spécifier un parcours réalisable

## Entrées

But utilisateur, écrans existants, direction validée, composants disponibles,
contenus réellement raccordés et formats visés. Identifier ce qui peut changer
avant de proposer une nouvelle composition ; conserver la direction déjà approuvée.

## Procédure

1. Décrire le chemin utile : point d’entrée, action principale, confirmation ou
   résultat visible et retour. Toute commande affichée doit correspondre à un
   effet local ou service réel ; ne pas inventer de contenu métier pour la remplir.
2. Pour chaque vue touchée, définir chargement, vide, contenu rempli, validation,
   erreur récupérable et écriture en cours. Une réponse perdue doit avoir un état
   de vérification distinct d’un échec certain.
3. Définir hiérarchie, espacements, typographie, icônes et cibles tactiles avec les
   composants/tokens existants. Préciser libellés, focus initial, parcours clavier
   et retour du focus après fermeture d’un dialog.
4. Contraindre la composition avec petit écran, clavier ouvert, texte long et
   contenu abondant. Vérifier les zones fixes : entête, composeur, actions et
   scroll ne doivent pas se recouvrir. Réutiliser le parcours d’overlay du produit.
5. Transmettre à Lin les états, interactions et critères visuels ; signaler une
   donnée ou capacité absente plutôt que dessiner un contrôle sans service.

## Réception

Examiner le rendu navigateur aux formats demandés, avec données remplies et erreur
visible. Contrôler géométrie, alignements, débordements, lisibilité et cohérence des
mêmes actions entre pages. Un aperçu statique seul ne qualifie pas les interactions.

Retourner composition et états, règles de disposition, composants réutilisés,
critères vérifiables et limites techniques. Distinguer design proposé, prototype
et interface réellement inspectée ; un choix de finalité produit revient à Nora.
