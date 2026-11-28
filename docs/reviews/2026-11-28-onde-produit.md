# Auto-revue — Onde dans le produit

## Périmètre

Premier lot d’implémentation du design validé : fondations visuelles et routes existantes.
Ni les données de composition du lab, ni ses faux modèles, quotas ou activités ne sont copiés.
Les services, données privées et contrats backend restent inchangés.

## Contrôles et corrections

- Un seul skin actif, onde.css, sans surcharge des anciens thèmes ; fonts locales avec licence.
- Header commun à toutes les vues et au compte/fournisseur. Axes exacts à six tailles.
- Textarea pleine largeur sans contrôles dedans, autogrow borné et synchronisé avec le DOM patché.
- Prompts rapides isolés dans composer.ts : portée personnelle/fil, texte échappé,
  ajout au brouillon sans message ni création de session ; recherche locale et accès bibliothèque.
- Attachements en overlay ; mêmes restrictions de fichiers qu’auparavant.
- Dictée et lecture existantes conservées ; pas d’activation d’un service supplémentaire.
- Modèles : champs, filtres et bouton d’application dans un dialog compact ; choix du fil et défaut conservés.
- Les onze personnages entourent Nora coordinatrice, sans rôles assignés ni lancement d’agents.
- Correction : le header masqué horizontalement pouvait défiler d’un pixel au focus ; overflow:clip
  interdit ce scroll tout en gardant l’axe de référence. Vérifié après des ouvertures/fermetures d’overlay.
- Correction : styles du picker de modèles adaptés à son vrai markup, avec header/filtres fixes,
  liste seule défilante et action toujours visible.
- Tests historiques adaptés aux nouveaux points d’entrée et leurs preuves isolées de celles d’Aurore.

## Limites assumées

Le composeur global déjà fonctionnel reste disponible dans les vues hors conversation.
Les indicateurs contexte/quotas ne sont pas exposés actuellement ; les nombres du lab ne sont pas affichés.
Les personnages restent un catalogue d’identités. Skills/personnalités exécutables, automatisations,
flows et mémoire complète seront raccordés dans leurs propres lots métier.
Aucun nouveau fournisseur ou modèle réellement appelé pendant cette qualification.

## Preuves

qualification/ui/onde-product : géométrie six formats, captures du produit, rapports des suites
onboarding, engine-setup, remote-data, continuity, conversations ; contrôle HTTPS read-only.
Auto-revue uniquement ; pas de prétention à une revue indépendante ni à un test physique.


## Résultat constaté

Typage, format, build et tests unitaires passent (25 réussis, 1 opt-in ignoré).
Les six suites navigateur passent : Onde, continuité, conversations, onboarding,
fournisseurs et projets/MCP. Le contrôle HTTPS a confirmé les empreintes JS/CSS/PNG/TTF,
les vraies conversations et leurs modèles, les avatars et overlays, sans mutation
ni appel modèle. La session QA dédiée a été révoquée ; sessions utilisateur préservées.

- Vérification répétée du nouvel outil QA : un changement rapide de viewport pouvait
  être mesuré avant l’événement visualViewport. Le shell est maintenant borné par
  min(visualViewport,100dvh) pour rester dans la fenêtre, même avant cet événement.
  Le test attend ensuite la stabilisation du viewport pour mesurer la géométrie.
