---
name: dev-quality
description: "Qualifier un comportement par exécution de tests et parcours ciblés."
---

# Qualifier un comportement par exécution

## Définir ce qui doit être prouvé

Lire demande, critères, diff et environnement de test. Séparer comportement produit,
fixture et frontière simulée. Transformer chaque invariant important en observation
indépendante du mécanisme utilisé pour l’implémenter.

## Construire la qualification

1. Exécuter le chemin utile sur le bundle ou artefact figé. Choisir ensuite les
   échecs pertinents au changement : double envoi, autre compte, réponse perdue
   après effet, annulation, redémarrage ou réponse tardive appliquée à une autre vue.
2. Réutiliser les suites et fixtures du dépôt ; simuler uniquement les frontières
   nécessaires et annoncer lesquelles. Une assertion sur un texte généré ne prouve
   pas que le parcours navigateur ou le reçu durable fonctionne.
3. Utiliser une base temporaire dédiée pour les invariants SQL, avec nettoyage
   en finally. Séquencer les suites lourdes sur petite machine et ne pas modifier
   le bundle pendant qu’un navigateur le qualifie.
4. En UI, vérifier données remplies, noms longs, erreur visible, clavier/focus,
   zone de scroll, actions fixes et mobile étroit. Inspecter les captures, pas
   seulement le nombre de routes ou un indicateur de débordement global.
5. Avant un appel réel, vérifier sa portée : pas de génération LLM payante, message
   externe ou paiement ajouté pour tester une fonction sans autorisation couvrant
   cet effet. Préférer une fixture isolée quand elle peut établir l’invariant.

## Interpréter le résultat

Un échec de fixture se corrige explicitement ; il ne justifie pas de relâcher une
règle produit. queued/running et reçu absent ne prouvent pas la réussite ni l’échec.
Après correction, rejouer les cas affectés ; élargir seulement si une incertitude
nouvelle le justifie.

Retourner commandes, environnement, assertions, résultats, reproduction des défauts,
frontières simulées, cas non couverts et nettoyage. Conserver des preuves expurgées ;
une auto-qualification n’est pas une revue indépendante.
