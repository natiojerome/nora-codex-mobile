---
name: test-reprise
description: "Éprouver les invariants de doublons, concurrence, isolation, budgets et redémarrage avec des fixtures contrôlées."
---

# Qualifier reprise et isolation

Pour chaque invariant touché, définir une observation qui pourrait le contredire et l’état durable à examiner.

1. Choisir les cas pertinents : double demande, perte de réponse après effet, conflit de version, arrêt/redémarrage, ancien bail ou retrait d’autorité. Ne pas multiplier une matrice sans risque correspondant.
2. Utiliser une base temporaire dédiée pour SQL et des frontières externes simulées qui enregistrent les effets. Compter l’effet réel et le reçu, pas seulement le nombre d’appels au mock.
3. Vérifier séparation de comptes/projets et limites de concurrence/budget, y compris pour les sous-agents quand le produit en dispose.
4. Après coupure, inspecter état/tentative puis reprendre. L’action inconnue doit être réconciliée avant répétition ; queued/running et reçu absent ne prouvent pas réussite ou échec.
5. Séquencer les suites lourdes et nettoyer en finally. Une qualification ne crée pas implicitement de facture, paiement, envoi externe ou génération LLM payante.

Livrer invariant, injection de panne, état avant/après, nombre d’effets, résultat de reprise et nettoyage. Distinguer preuve de fixture, qualification SQL et validation fournisseur réelle ; signaler les scénarios non testés.
