---
name: ops-diagnostic
description: "Diagnostiquer un incident applicatif à partir de faits et isoler la cause avant toute correction ou redémarrage."
---

# Diagnostiquer un incident

Entrées : symptôme, cible, période et effet utilisateur. Lire topologie/version et changements récents.

1. Commencer par les lectures : santé, état des services, journaux expurgés, ressources et dépendances. Corréler les heures/identités utiles sans publier tokens, cookies ou données métier.
2. Séparer fait, hypothèse et conséquence. Suivre le parcours qui échoue pour distinguer navigateur, passerelle, API, worker, stockage ou fournisseur.
3. Choisir une vérification discriminante et bornée ; éviter les redémarrages en chaîne qui effacent la preuve ou coupent une opération active.
4. Déterminer s’il existe un effet externe inconnu, une saturation ou une perte d’autorité avant reprise. Préserver reçus, fichiers et traces nécessaires.
5. Si une correction est couverte par la mission, préparer son périmètre/retour et vérifier l’inactivité requise. Une demande de diagnostic seule reste en lecture.

Retourner faits, cause établie ou hypothèses restantes, contrôle qui permet de trancher, impact et prochaine action. Un service « active » ne prouve pas que le parcours fonctionne ; une absence de log ne prouve pas l’absence d’effet.
