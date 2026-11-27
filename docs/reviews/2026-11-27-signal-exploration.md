# Auto-revue — Signal, alternative avec couverture du harness

Revue de l’agent implémenteur, pas de revue indépendante revendiquée.

- Orbite appréciée est conservée. Nouvelle composition et police, sans ajout de
  styles au produit, ni modifications des anciens prototypes.
- Agents, skills et personnalités sont distincts dans les modèles et les icônes.
  Création et configuration locales ; attribution à un agent, projet ou fil.
- Modèles des agents séparés du modèle du fil. Personnalité par défaut et choix
  propre à une conversation ; skills associés explicitement, sources SKILL.md lisibles.
- Menu à trois rubriques et quatre liens, testé sans scroll sur petit téléphone.
  Les réglages ont une vue propre, testée par son titre pour éviter un fallback
  silencieux sur une conversation. Une action de profil initialement coupée a
  été déplacée dans un footer fixe visible.
- Contraste secondaire relevé, noms longs tronqués dans les petites cartes,
  données saisies échappées ; une personnalité contenant du HTML reste du texte.
- Routines sans LLM, simulation d’événements, file et capacité ont leur place.
  Un agent en pause ne peut pas être choisi pour une nouvelle délégation.
- Voix, données, notifications et exécutions restent simulées, signalées comme
  prototype ; aucune clé demandée, aucun backend ou MCP contacté.
- Publication atomique préserve l’application réelle et Orbite byte pour byte.
  Aucune modification de données, de services ou de reverse proxy.

Contrôles du dépôt réussis : check, format:check, build et 25 tests unitaires
(wrapper PG facultatif ignoré ; aucun stockage backend modifié).
Qualification dédiée réussie sur quatre formats, 17 vues et parcours détaillés.
Limite : validation esthétique à recueillir ; pas de test sur le téléphone physique.

Vérification HTTPS réussie le 27 novembre à 22:52 UTC : assets publiés conformes,
contrôles de la démo accessibles, zéro API, produit et Orbite préservés. Les
planches ont été relues, dont l’action fixe du profil et les contrôles personnalisés.
Aucune validation esthétique finale revendiquée.
