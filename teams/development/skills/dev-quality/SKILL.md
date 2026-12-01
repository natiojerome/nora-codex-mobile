---
name: dev-quality
description: "Construire et exécuter une qualification ciblée d'un changement, notamment reprise, concurrence, isolation et parcours mobile."
---

# Qualification par comportement

Transforme les critères de réception en observations indépendantes de l'implémentation. Priorise chemin utile, perte de réponse après commit, double envoi, autre compte, annulation, redémarrage et retour arrière.

Utilise les tests et outils déjà présents. Réserve les mocks aux frontières ; une assertion sur une chaîne générée ne prouve pas que le parcours fonctionne. Les invariants SQL exigent une base temporaire dédiée. Les tests de navigateur utilisent un bundle déjà construit et figé, sans reconstruction concurrente.

Sur une petite machine, séquence les suites lourdes et assure le nettoyage en finally. Un test de reprise ne doit pas créer des appels LLM payants, envoyer un message externe ou modifier une donnée réelle sans autorisation couvrant cet effet.

Examine les captures rendues avec noms longs et données remplies : éléments hors écran, footer qui défile, overlay caché et perte de focus ne se résument pas au nombre de routes.

Retourne commandes exactes, résultats, cas non couverts et fixtures nettoyées. Un état queued/running n'est pas une preuve de réussite. Conserve une preuve expurgée des secrets et données privées.
