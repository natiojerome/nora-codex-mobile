---
name: frontend-navigation
description: "Corriger routes, retour, rechargement et liens liés à une conversation en conservant son identité et ses brouillons."
---

# Préserver l’identité dans la navigation

Lire le manifeste de routes, le store de conversation et le parcours de retour attendu avant modification.

1. Identifier la source de vérité de l’ID du fil. Une conversation existe au serveur avant le premier message ; un clic de réglage n’en crée pas une autre.
2. Conserver cet ID dans les URLs liées, retour, rechargement et liens directs. Éviter qu’un défaut global ou une préférence locale remplace le modèle/personnalité propre au fil.
3. Fermer ou restaurer les overlays selon la route ; un changement de page doit être visible. Les liens réels gardent un href utilisable et une sémantique accessible.
4. Invalider les lectures de l’ancien contexte et préserver les brouillons tant que l’utilisateur n’a pas choisi de les abandonner.
5. Tester entrée directe, retour navigateur, rechargement, aller-retour réglages/prompts et navigateur sans stockage local. Vérifier au serveur qu’aucun nouveau fil n’a été créé implicitement.

Rendre routes/actions corrigées, identité observée avant/après, tests exécutés et limites. Un besoin de contrat ou de création serveur remonte à Milo via Nora ; ne pas le masquer par une fausse donnée client.
