---
name: ops-restauration
description: "Vérifier une sauvegarde puis préparer ou réaliser une restauration autorisée avec cible isolée, conflits et preuve de reprise."
---

# Vérifier et restaurer une sauvegarde

Identifier archive/version, cible, données à restaurer et état à conserver. Une archive existante n’est pas une sauvegarde restaurable démontrée.

1. Vérifier intégrité, déchiffrement possible et contenu attendu sans exposer les secrets. Identifier schéma, dépendances, propriétaires et permissions.
2. Préférer une restauration isolée pour qualifier l’archive. Ne pas écraser l’installation courante sous couvert d’un essai.
3. Pour un remplacement autorisé, sauvegarder l’état actuel et déterminer les conflits/modifications depuis l’aperçu. Tenir l’admission nécessaire ; préserver les clés/volumes hors portée.
4. Restaurer dans un ordre compatible et conserver le point de progression. Après interruption, réconcilier l’étape atteinte avant de recommencer.
5. Contrôler données, intégrité, accès et parcours utile sur la cible. Nettoyer uniquement les ressources techniques créées pour cet essai.

Retourner archive et cible identifiées, vérifications réalisées, état restauré et limites. Lire un en-tête ou lister une archive prouve sa lisibilité, pas une restauration complète. Un simple rollback de code n’est pas une restauration de base.
