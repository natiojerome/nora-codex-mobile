---
name: dev-operations
description: "Préparer ou effectuer une livraison autorisée avec vérification d'inactivité, sauvegarde privée, santé des services et compatibilité de retour arrière."
---

# Livraison avec état préservé

Lis la topologie et les scripts de déploiement réels. Distingue assets, API, worker, broker, base et état privé. Un conteneur de base ne signifie pas que le moteur ou ses projets doivent être conteneurisés.

Avant une modification d'exécution, ferme la course entre contrôle d'inactivité et nouvelles soumissions avec le mécanisme de maintenance du produit. Préserve les runs, captures vocales et baux ; ne tue pas un travail actif pour accélérer une livraison.

Conserve une sauvegarde privée des données et réglages concernés avant un changement risqué. Vérifie propriétaires et permissions ; ne place jamais credentials, cookies, clés ou archives privées dans Git ou les journaux publics.

Applique la migration et les releases dans l'ordre compatible. Un rollback doit savoir lire les nouveaux formats de données ; une vieille release peut devoir être refusée. Ne simule pas une restauration de base par un simple retour de code.

Après livraison, vérifie santé, version servie, parcours HTTPS et conservation des données. Publie seulement les preuves expurgées. Installation neuve, reprise après incident et restauration intégrale sont des qualifications distinctes : annonce uniquement celles réalisées.
