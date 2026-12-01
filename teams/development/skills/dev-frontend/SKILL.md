---
name: dev-frontend
description: "Implémenter ou réparer une interface existante, ses états asynchrones et sa navigation sans perdre l'identité de conversation ou les brouillons."
---

# Frontend à état fiable

Lis la route, le store et les composants concernés avant de changer une vue. Préserve l'identifiant du fil dans la navigation, le retour arrière, le rechargement et les overlays. Une nouvelle vue ne crée pas implicitement une conversation.

Pour une mutation, distingue validation, envoi, succès confirmé, refus et issue inconnue. Après une réponse perdue, relis le reçu avec la même identité d'opération avant de répéter. Bloque les soumissions simultanées et conserve le brouillon en cas de conflit.

Le résultat d'une requête ancienne ne doit pas remplacer l'état d'un autre compte, d'une autre route ou d'un dialog fermé. Capture l'identité de l'action et vérifie-la à la réception. Nettoie écouteurs, capture micro et polling lorsque leur portée se termine.

Réutilise tokens et composants du design actif. Échappe les données à la bonne frontière ; aucun secret serveur dans le bundle ou le stockage navigateur. Vérifie des noms longs, un catalogue rempli et les erreurs sur petit mobile. Utilise les tests de navigation/interactions existants pour prouver le comportement modifié.
