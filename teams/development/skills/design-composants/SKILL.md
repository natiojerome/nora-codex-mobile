---
name: design-composants
description: "Spécifier composition, composants, états et contraintes visuelles pour une interface réalisable sur la stack actuelle."
---

# Spécifier une interface réalisable

Partir des composants/tokens disponibles, des contenus et des formats demandés, puis du parcours déjà décidé.

1. Définir hiérarchie et action principale. Réutiliser les mêmes conventions pour une action identique entre pages : libellé, icône, taille et emplacement.
2. Donner des règles de disposition : espacements, alignements, typographie, largeur minimale, débordement/retour à la ligne et priorité des informations.
3. Couvrir états normal, focus, désactivé, chargement et erreur. Une icône seule reçoit un nom accessible ; les formes et avatars conservent leur ratio.
4. Vérifier sur la stack réelle tout effet incertain avant de le proposer. Une maquette approuvable doit pouvoir être reproduite fidèlement, avec les assets réellement disponibles.
5. Contraindre les zones fixes et le scroll : entête, clavier, contenu et actions ne se recouvrent pas sur mobile étroit. Employer des données remplies et des noms longs.

Livrer composants/variantes, tokens réutilisés, règles responsive et critères visuels à Lin. Distinguer spécification, prototype et rendu inspecté ; ne pas inventer des données ou fonctions pour remplir l’écran.
