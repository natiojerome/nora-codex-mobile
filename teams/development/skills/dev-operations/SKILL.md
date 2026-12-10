---
name: dev-operations
description: "Installer et livrer une application sur des ressources existantes, avec reprise et contrôle de santé."
---

# Installer et livrer une application sur des ressources existantes

## Préparer une livraison vérifiable

Lire topologie, unités/services, scripts, artefacts et conventions de déploiement.
Identifier version en place, données privées, composants à changer et parcours de
santé réel. Un conteneur SQL n’implique pas que toute l’application est conteneurisée.
La création des ressources fournisseur appartient à Adam ; ne pas la faire
implicitement pendant une livraison applicative.

## Ordre des opérations

1. Exécuter les contrôles requis sur l’artefact candidat et consigner sa version
   ou empreinte. Préparer configuration et release hors du chemin actif ; ne pas
   reconstruire en place un bundle utilisé pour les essais.
2. Relever les travaux/captures actifs. Utiliser le mécanisme de maintenance ou
   d’admission existant pour fermer la course avec de nouveaux travaux pendant le
   remplacement. S’il manque, signaler la limite avant un arrêt qui couperait un effet.
3. Avant un changement risqué, sauvegarder données et réglages concernés dans un
   espace privé et vérifier leur lisibilité. Propriétaires et permissions font
   partie de la livraison. Aucun credential ou cookie dans les preuves publiques.
4. Appliquer migration et versions dans un ordre compatible. Conserver l’ancienne
   release et préciser si elle sait relire les données nouvelles. Revenir au code
   ne restaure pas une base modifiée ; ne pas promettre un rollback impossible.
5. Vérifier services, version réellement servie et chemin HTTPS utile, puis lever
   la maintenance. Contrôler conservation des données et fin des opérations en cours.

## Échec et résultat

Sur échec, établir l’étape atteinte avant de recommencer. Appliquer seulement le
retour préparé et encore compatible ; si l’état est inconnu, réconcilier et rendre
le blocage plutôt que rejouer une migration destructive.

Retourner versions, changements, résultats de santé/parcours, sauvegarde réellement
contrôlée, retour possible et limites. Installation neuve, reprise après incident
et restauration intégrale sont trois qualifications distinctes. Les essais
installateur utilisent un hôte vierge jetable selon les instructions du projet,
pas une installation existante ou un serveur client.
