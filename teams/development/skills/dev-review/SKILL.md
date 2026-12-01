---
name: dev-review
description: "Relire un diff pour trouver les défauts actionnables de logique, régression, sécurité ou exploitation, avec preuve et localisation."
---

# Revue fondée sur les défauts

Lis le périmètre, le diff puis les appelants affectés. Recherche d'abord les effets observables : perte de données, autre compte visible, permission élargie, répétition externe, parent bloquant ses enfants ou réponse obsolète appliquée à une autre vue.

Pour chaque constat, donne déclencheur concret, effet, emplacement et preuve ou scénario de reproduction. Distingue défaut confirmé, hypothèse à vérifier et choix de conception documenté. N'invente pas un résultat de test que tu n'as pas exécuté.

Vérifie migrations, déploiement/rollback et reprise de travaux en cours. Une limite assumée n'est pas automatiquement un bug, mais une promesse UI contraire à cette limite l'est.

Reste en lecture seule sauf mission explicite de correction. Retourne les constats actionnables par gravité et les incertitudes matérielles ; évite les listes de préférences de style. Une auto-revue doit être identifiée comme telle et ne remplace pas une revue indépendante.
