# Auto-revue — brouillons et corbeille, 30 novembre 2026

Auto-revue du diff, pas une revue indépendante. Périmètre établi avant code dans
la spec BROUILLONS-ET-SUPPRESSION-CONVERSATIONS.md.

## Contrôles
- Les réservations serveur conservent ID/projet/modèle/mode sans apparaître comme
  conversation ni créer de copie MCP avant le premier message envoyé.
- Tombstone transactionnel, verrou session commun au submit, idempotence,
  contrôle compte lié/projet et interdiction des runs non terminaux.
- Fil supprimé exclu des listes missions, accès et retries ; restauration explicite.
- Archive MCP CAS et outbox durable : issue inconnue rejouée avec les mêmes arguments,
  conflit de version relu, copie vide vérifiée avant nettoyage, premier envoi arrivé
  pendant le nettoyage réactive la même copie. Pas de hard-delete annoncé.
- Annulation et conflit restent dans le dialog. Réponse DELETE perdue vérifiée par
  la corbeille serveur ; aucun succès déduit d'un simple 404.
- Défaut trouvé et corrigé : course entre requêtes liste active/corbeille après
  Back/Forward. Invalidation par génération et mode porté dans URL normalisée.
- Capture de confirmation à 320 px relue : texte et boutons visibles, alignements
  conservés. Aucun redesign, aucune modification voix/brokers/fournisseurs.

## Validation et limites
67 tests backend réussis, 21 tests PostgreSQL isolés réussis ; check, format et build.
Le parcours UI dédié teste brouillon/reload/premier envoi, suppression annulée,
conflit, réponse perdue, navigation Back/Forward, corbeille et restauration, ainsi
que les formats 320/390/768/1440. Suite UI générale et contrôle HTTPS consignés
après leur exécution dans QUALIFICATION.md.
Une copie uniquement MCP reste en lecture seule ; import/reprise inter-harness à
livrer séparément. Corbeille restaurable, sans purge définitive ni suppression des
fichiers du projet. Les copies archivées restent conservées sur le MCP.

Contrôle après déploiement : migration 009, API/gateway/worker/assets publiés avec
sauvegarde SQL privée préalable. Services sains et brokers voix/moteur préservés.
Quatre copies MCP vides archivées ; dix conversations actives et 44 messages
(22 demandes/22 réponses) comparés au MCP, sans perte ni doublon. Audit HTTPS des
37 routes sur quatre formats réussi, assets identiques au build, zéro écriture
métier/modèle pendant le contrôle et session QA révoquée. Preuves :
qualification/conversation-lifecycle. Aucun fil réel contenant des messages
supprimé pour les essais. L'import/reprise exécutable MCP reste à livrer.
