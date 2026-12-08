# MCP et compte — auto-revue du 8 décembre 2026

Revue personnelle du diff après les tests ; aucune revue indépendante revendiquée.
Périmètre : docs/specs/MCP-LISIBILITE-ET-COMPTE.md.

- Menu, titre et onglet utilisent MCP ; chemin /connexions et callback OAuth
  conservés pour ne pas casser liens ni contexte de conversation.
- Compte et changement de profil dans Réglages ; rechargement complet sur /reglages
  après changement pour abandonner les caches du précédent propriétaire.
- Cartes : nom qui revient à la ligne, état textuel, deux faits libellés, URL dans
  le dialog. Aucun droit ajouté, aucun accès confondu avec la disponibilité.
- Les services essentiels restent requis ; leurs actions de gestion existantes
  sont conservées. Chargement, erreur, catalogue partiel et portée vide explicites.
- Contrôles types/format/build/backend et quatre suites navigateur réussis.
  Les anciens libellés attendus par les tests ont été corrigés. Un premier essai
  de menu utilisait le bouton mobile sur desktop ; le test vérifie maintenant le
  menu en viewport mobile, sans changer le runtime pour satisfaire le test.
- Captures relues :320px, nom long, adresse longue, erreur de mot de passe dans le
  dialog ; suites de conversation avec réponses remplies. Pas de nouvelle image.
- Déploiement statique avec release précédente conservée ; ni API, ni worker,
  ni installateur, ni données métier modifiés. Smoke live séparé, sans écriture
  utilisateur ni appel LLM. Preuves dans output/playwright/mcp-readability.

Aucun défaut bloquant trouvé dans ce périmètre. L’échec conversation/projet de
l’audit précédent reste distinct : cette livraison ne prétend pas le résoudre.
