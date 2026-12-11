---
name: dev-quality
description: "Choisir et orchestrer une qualification ciblée de parcours ou de reprise, en distinguant preuve réelle et simulation."
---

# Cadre de travail

## Choisir la méthode

- test-parcours : usage navigateur, erreur, navigation et géométrie.
- test-reprise : doublons, concurrence, isolation, budgets ou redémarrage.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Transformer les critères en observations indépendantes de l’implémentation. Utiliser les outils du dépôt, un artefact figé et des données isolées. Séquencer les suites lourdes, nettoyer même en échec et rendre les frontières simulées visibles. Aucun effet réel payant ou externe ajouté pour tester sans portée autorisée.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
