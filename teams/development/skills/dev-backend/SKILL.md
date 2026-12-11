---
name: dev-backend
description: "Orienter un traitement serveur vers API, persistance ou intégration, en conservant autorité et invariants métier."
---

# Cadre de travail

## Choisir la méthode

- backend-api : contrat d’entrée/sortie et validation.
- backend-persistance : transition durable, transaction et reprise.
- backend-integration : adaptateur fournisseur ou harness et effet externe.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Définir propriétaire, état autorisé et invariant avant le mécanisme. Dériver les droits de la session, valider aux frontières et garder domaine/ports indépendants des adaptateurs. Effet local et reçu sont atomiques ; effet externe inconnu se réconcilie. Tester l’isolation ou la reprise réellement touchée sur une fixture adaptée.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
