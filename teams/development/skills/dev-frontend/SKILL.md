---
name: dev-frontend
description: "Orienter une modification frontend vers les interactions ou la navigation, avec contexte et données préservés."
---

# Cadre de travail

## Choisir la méthode

- frontend-interface : composant, formulaire, dialog et réponse asynchrone.
- frontend-navigation : route, retour, liens et identité de conversation.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Lire route/store/contrat, relier l’action à des états visibles, conserver brouillon et ID de fil, puis vérifier le contexte avant d’appliquer une réponse. Réutiliser les composants et échapper les données. Tester le parcours réel et l’échec pertinent sans fausse donnée de secours.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
