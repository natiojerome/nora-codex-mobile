---
name: dev-contrats
description: "Définir une frontière et ses contrats pour un changement transversal, avant implémentation."
---

# Définir les contrats d’un changement

Entrées : comportement attendu, appelants, données concernées et contraintes de compatibilité.

1. Suivre un cas réel de l’entrée au stockage/fournisseur ; relever où sont décidés identité, autorité et état métier.
2. Proposer la plus petite frontière qui porte ce comportement. Décrire entrées/sorties, propriétaire de la donnée, erreurs, versions et invariants ; ne pas recopier le schéma fournisseur dans le domaine.
3. Pour une mutation, séparer transaction locale, effet externe et reçu. Définir ce qui établit réussite, refus ou issue inconnue, et comment réconcilier sans répéter l’effet.
4. Comparer les alternatives qui changent coût, exploitation ou compatibilité. Refuser une abstraction dont aucun appelant réel n’a besoin.
5. Définir les cas de réception : chemin utile et au moins le scénario d’échec qui menace l’invariant. Une correction locale sans nouvelle frontière retourne à son développeur.

Livrer décision, contrats, dépendances autorisées, fichiers/appelants touchés, alternatives motivées et questions ouvertes. Une proposition n’est pas une intégration livrée. Une migration durable distincte suit dev-migration si ce workflow est sélectionné.
