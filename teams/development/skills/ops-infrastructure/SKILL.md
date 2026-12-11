---
name: ops-infrastructure
description: "Orienter une action fournisseur vers serveur, DNS ou suppression, avec cible, budget et réconciliation explicites."
---

# Cadre de travail

## Choisir la méthode

- infra-serveur : provisionnement ou alimentation Hetzner.
- infra-dns : enregistrement et publication de zone OVHcloud.
- infra-suppression : suppression ciblée et nettoyage de serveur.

Appliquer les seuls parcours nécessaires à l’objectif. Un nom cité ne charge pas
un skill absent de la sélection ; ne pas sous-déléguer pour le consulter.

## Compatibilité et invariants

Lire l’état du fournisseur et la cible, puis le contrat réellement exposé. Une connexion MCP n’est pas une configuration fournisseur. Vérifier prix et plafond avant dépense ; aucune extension de cible implicite. Conserver clés/reçus et réconcilier les issues inconnues. Secrets dans le portail privé, jamais dans les arguments ou rapports. Ne pas inventer achat de domaine, volumes ou boîtes mail si les outils manquent.

Si ce cadre est le seul skill sélectionné, appliquer ces étapes générales et
consulter les contrats/conventions disponibles plutôt que supposer les modules
chargés. Les anciennes sélections restent utiles, sans nouveau droit.

## Résultat

Rendre résultat, preuves, limites et blocages précis. Distinguer décision proposée,
action exécutée et résultat vérifié ; une dépendance absente reste explicite.
