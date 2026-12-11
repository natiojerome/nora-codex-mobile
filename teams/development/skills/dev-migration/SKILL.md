---
name: dev-migration
description: "Préparer une migration de responsabilité ou de format avec compatibilité, reprise et retour arrière explicites."
---

# Planifier une migration compatible

Il faut l’état actuel vérifié, l’état cible, les formats persistés et les lecteurs/écrivains qui coexisteront.

1. Inventorier données, identifiants métier, missions figées, files et versions encore actives. Identifier les invariants à conserver et la preuve de réconciliation possible.
2. Ordonner les changements : extension compatible, écriture/lecture du nouveau format, conversion vérifiable, puis retrait de l’ancien seulement quand ses lecteurs ont disparu.
3. Définir le point de reprise et une clé de progression persistée. Un redémarrage ne recommence pas une conversion ni une action externe déjà appliquée.
4. Décrire les contrôles avant/après, le traitement des données non convertibles et les conflits avec une modification concurrente. Ne pas transformer une inconnue en valeur par défaut silencieuse.
5. Vérifier ce que l’ancienne release peut encore lire. Distinguer retour du code, restauration de données et opération compensatrice ; une migration additive n’est pas toujours réversible.

Retourner séquence par version, compatibilité, critères de passage, stratégie de sauvegarde/reprise et limites du retour. Si une étape destructrice n’est pas autorisée, préparer son aperçu et rendre le choix matériel à Nora. L’exécution de livraison relève de Sacha.
