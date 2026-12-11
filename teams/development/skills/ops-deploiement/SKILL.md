---
name: ops-deploiement
description: "Publier une release testée sur des ressources existantes, avec admission maîtrisée, conservation des données et santé vérifiée."
---

# Publier une release

Il faut version candidate, résultats des contrôles, composants concernés et état réel de l’installation.

1. Préparer les artefacts hors des chemins actifs ; relever empreintes/version et configuration nécessaire. Ne pas reconstruire la release pendant sa qualification.
2. Contrôler les travaux actifs, puis tenir le mécanisme de maintenance/admission existant pendant le remplacement. Une simple observation d’inactivité ne ferme pas la course avec une nouvelle demande.
3. Pour un effet risqué, sauvegarder données/réglages concernés et vérifier lisibilité, propriétaires et permissions. Garder les anciennes releases.
4. Appliquer migration et code dans l’ordre compatible. Vérifier qu’une ancienne release saura lire les données produites avant de promettre son retour.
5. Vérifier services, version réellement servie et parcours utile sur l’origine réelle, puis lever la maintenance. Préserver données, accès et volumes existants.

En échec, établir l’étape atteinte et appliquer le retour préparé compatible, sans rejouer une écriture inconnue. Rendre versions, composants, preuves, retour et limites. Installer un serveur neuf ou prouver une restauration intégrale sont des qualifications distinctes.
