---
name: dev-operations
description: "Orienter exploitation et livraison vers déploiement, diagnostic ou restauration, en préservant l’installation."
---

# Cadre de travail

## Choisir la méthode

- ops-deploiement : publication ou installation d’une version.
- ops-diagnostic : incident à expliquer avant correction.
- ops-restauration : preuve de sauvegarde ou restauration de données.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Lire topologie, versions et état des travaux. Avant un effet risqué, préparer sauvegarde, admission et retour compatible. Après action, vérifier services, version et parcours utile. Ne pas confondre rollback du code, restauration de données et qualification d’installation neuve ; les ressources fournisseur relèvent d’Adam.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
