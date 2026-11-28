# Fidélité du design et faisabilité web
## Décision utilisateur — 28 novembre 2026
Nora : variante 2 Synthétique de design/identite-aube/aube-harmonisee.png.
Aurore v2 : direction visuelle validée.
Jérôme exige une implémentation fidèle des designs proposés. Ne pas proposer
d’éléments difficiles ou impossibles avec la stack web retenue.

## Avant toute nouvelle proposition
Vérifier les incertitudes de faisabilité par une preuve ciblée avant de présenter
la maquette. Si un effet ne peut être reproduit de façon fiable et performante
sur le téléphone cible, choisir dès le dessin une solution maîtrisée.
Ne pas vendre un effet puis le remplacer silencieusement pendant l’intégration.
Les images générées sont des références visuelles, pas une preuve de faisabilité.

## Transposition
- Conserver composition, proportions, hiérarchie, alignements, marges, typographie,
  couleurs, formes, icônes, portraits et états des composants validés.
- Utiliser des assets dédiés de qualité pour Nora Synthétique et les personnages.
  Le rendu 3D d’un portrait peut être une image ; il n’implique pas une scène 3D
  temps réel. Aucun nouvel effet animé n’est promis par la planche.
- Traduire les surfaces et lumières en CSS/SVG/assets maîtrisés et réutilisables,
  sans utiliser une capture complète de la maquette comme interface.
- Conserver la structure mobile compacte et les régions fixes titre/recherche/
  filtres, ainsi que le compositeur ; qualifier clavier et safe areas.
- Les cadres de téléphone, annotations extérieures et données d’exemple des
  planches ne sont pas du contenu produit.

## Réception
Comparer les captures de l’interface aux références aux mêmes dimensions.
Contrôler 320/360/390 px, textes longs, clavier, focus, scroll, chargement,
erreurs et performance. Corriger les écarts visuels avant livraison.
Distinguer dans le bilan : visuel implémenté, interactions raccordées,
comportements réellement testés et limites constatées.
Cette décision n’annonce ni une implémentation ni un déploiement déjà réalisés.
