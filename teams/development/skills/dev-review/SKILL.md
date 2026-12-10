---
name: dev-review
description: "Examiner un diff et ses appelants pour identifier des défauts actionnables."
---

# Revoir un diff pour trouver des défauts actionnables

## Périmètre

Lire l’intention du changement, les instructions du dépôt, le diff final et les
appelants touchés. Rester en lecture seule sauf mission explicite de correction.
Identifier la version examinée pour ne pas commenter une ancienne implémentation.

## Analyse

1. Suivre les données et effets depuis les points d’entrée modifiés. Chercher
   d’abord perte de données, accès à un autre compte, élargissement de permission,
   répétition externe et application d’une réponse au mauvais contexte.
2. Examiner les chemins de refus, exception, reprise et concurrence. Une action
   qui réussit avant perte de réponse ne doit pas devenir librement rejouable.
   Comparer les invariants métier aux conditions réellement appliquées.
3. Vérifier les contrats, migrations et ordre de livraison. Tester par lecture du
   code si une ancienne release peut lire les nouveaux formats et si les missions
   déjà planifiées conservent leur identité/droits.
4. Examiner les preuves fournies : ce qu’un mock démontre, ce qui requiert SQL,
   navigateur ou fournisseur réel. Ne pas annoncer un test non exécuté. Si une
   hypothèse matérielle reste ouverte, donner le contrôle qui permettrait de trancher.

## Forme d’un constat

Indiquer gravité, fichier/emplacement, déclencheur concret, effet observable et
preuve ou scénario reproductible. Éviter les préférences de style sans effet,
les risques purement spéculatifs et les réécritures hors demande. Une limite
assumée n’est pas automatiquement un défaut ; une promesse UI contraire en est un.

Rendre les constats triés par conséquence, puis les incertitudes utiles. Si aucun
défaut n’est établi, le dire avec le périmètre et les limites de lecture. Retirer
un constat contredit par les preuves. Une auto-revue doit être identifiée ; Léa
qualifie séparément le comportement lorsque cela apporte une preuve supplémentaire.
