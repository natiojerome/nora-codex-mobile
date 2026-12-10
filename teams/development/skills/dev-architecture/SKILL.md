---
name: dev-architecture
description: "Définir frontières, contrats et migration pour un changement transversal ; sans implémentation locale."
---

# Concevoir un changement transversal

## Entrées

Comportement attendu, contraintes du dépôt, points d’entrée concernés, interfaces
existantes et compatibilité requise. Lire les instructions du workspace et les
contrats pertinents ; une ancienne architecture documentée ne prouve pas l’état livré.

## Méthode

1. Suivre un cas réel depuis son entrée jusqu’au stockage ou fournisseur. Relever
   les responsabilités actuelles, les identifiants utilisés et les dépendances.
2. Énoncer la décision structurelle nécessaire. Si un correctif local suffit,
   le dire : ne pas créer un port ou un service pour remplir une architecture cible.
3. Définir la frontière minimale : entrées/sorties, propriétaire de la donnée,
   erreurs, versions et responsabilités. Le domaine reste indépendant du SQL,
   framework et SDK ; le harness traduit les identifiants moteur aux frontières.
4. Pour une mutation, décrire qui autorise, qui écrit et qui conserve le reçu.
   Préciser transaction locale, effet externe, résultat inconnu et réconciliation.
   Deux écritures indépendantes ne constituent pas une transaction atomique.
5. Comparer les alternatives seulement si elles changent coût de modification,
   compatibilité ou exploitation. Prévoir un ordre de migration compatible avec
   les travaux déjà planifiés et un retour qui peut lire les données produites.

## Vérification et sortie

Vérifier le graphe réel des imports/appelants et les contrats de chaque frontière.
Donner un scénario de réception par invariant important, dont un échec pertinent.
Livrer décision, contrats/fichiers concernés, alternatives écartées avec leur coût,
ordre des étapes et questions non résolues. Distinguer proposition et code exécuté.

Exemple : isoler le stockage du harness exige une identité métier persistante et
un adaptateur ; aligner un bouton ne nécessite pas de nouvelle frontière.
