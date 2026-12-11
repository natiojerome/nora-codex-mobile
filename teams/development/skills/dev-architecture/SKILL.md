---
name: dev-architecture
description: "Orienter un changement transversal vers la définition de contrats ou le plan de migration, avec des frontières proportionnées."
---

# Cadre de travail

## Choisir la méthode

- dev-contrats : nouvelle frontière, dépendances ou contrat.
- dev-migration : coexistence de versions, conversion ou déplacement de responsabilité.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Lire le chemin réel et les invariants ; choisir la frontière minimale, décrire les contrats puis leur compatibilité et la preuve de réception. Un correctif local reste local. Identifiants métier et domaine restent indépendants du harness, SQL et SDK.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
