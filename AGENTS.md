# Instructions de développement

## Périmètre

Ce projet construit une assistante mobile autour du moteur Codex CLI. Lire `CADRAGE.md` pour les besoins exprimés et distinguer les exigences des mécanismes encore proposés. Ne pas annoncer une fonction comme disponible sans preuve.

## Qualité et modularité

- Écrire des modules aux responsabilités claires et aux interfaces explicites.
- Isoler l’adaptateur du harness et les intégrations fournisseurs du domaine métier, du stockage et de l’interface.
- Conserver les identifiants métier indépendants des identifiants des moteurs.
- Préférer un standard adapté à un format spécifique au projet ; documenter et versionner les schémas internes nécessaires.
- Éviter les abstractions spéculatives et les dépendances inutiles.
- Définir les commandes de formatage, lint, vérification des types et tests quand la stack sera choisie ; exécuter les contrôles pertinents avant livraison.

## Contenus portables

- Utiliser `AGENTS.md` pour les instructions du dépôt et des dossiers.
- Utiliser des dossiers de skills avec un `SKILL.md` conforme aux conventions Agent Skills et des ressources référencées relativement.
- Réutiliser ou améliorer les skills existants avant d’en créer de nouveaux.
- Garder les réglages propres à un moteur séparés des instructions réutilisables.
- Préférer MCP pour les outils externes lorsque ce protocole convient.
- Ne pas inclure de secrets ni de chemins propres à cette machine dans les contenus destinés à être partagés.

## Exécution fiable

- Faire respecter les limites de concurrence et les budgets, y compris pour les sous-agents.
- Persister la progression et distinguer mission logique et tentative.
- Réconcilier une action externe d’issue inconnue avant de la répéter.
- Tester les comportements critiques : reprise, doublons, concurrence, budgets et compatibilité des adaptateurs.

## Socle TypeScript

- Node22.18+ en développement, Node24 dans l'image épinglée ; dépendances via npm ci et lockfile.
- Contrats et core sans framework, SQL ou SDK moteur. Application dépend des ports ; modules concrets assemblés uniquement dans server/app.
- npm run check, npm run format:check, npm run build et npm test avant commit de code.
- npm run test:postgres pour les changements de file/stockage/API : conteneur temporaire dédié, jamais une base existante.
- Les essais modèle réels sont opt-in ; vérifier leur budget/fournisseur avant appel. Ils ne sont pas déclenchés par les contrôles ordinaires.
- Conserver les profils AppArmor/seccomp du worker et qualifier les commandes natives après leur modification ; ne pas contourner silencieusement le sandbox.
- L'état local et les credentials restent hors Git. Les données MCP et les anciennes installations ne sont pas migrées implicitement.
- Mettre à jour docs/QUALIFICATION.md et l'état du cadrage en distinguant code livré, intégrations qualifiées et fonctions encore à réaliser.

## Transition monorepo

- La structure cible est docs/architecture/STRUCTURE.md ; les automatisations sont définies dans docs/architecture/AUTOMATISATIONS.md.
- Workspaces initiaux : packages/admin-core, mcps/firewall et mcps/reverse-proxy. Chaque package déclare ses dépendances et ses exports ; pas d’import source entre workspaces.
- npm run check et npm run build construisent les workspaces avant de contrôler le backend existant. Ne pas déplacer server/ sans un lot de migration dédié.
- Les MCP historiques de lecture et d’aperçu restent distincts du service natif d’administration versionné pour Caddy, UFW et les tâches récurrentes. Ne pas exposer une mutation tant que son audit, verrouillage, idempotence et retour arrière ne sont pas qualifiés.
- Les unités natives d’observation sont des modèles non déployés. Le diagnostic Ubuntu est en lecture seule ; le bootstrap natif Ubuntu22.04+ est qualifié selon docs/QUALIFICATION.md et output/qualification/bootstrap. Les observations optionnelles restent distinctes des services requis.

## Synchronisation et qualification

- GitHub sert à synchroniser le dépôt ; ne pas ajouter de CI GitHub Actions sans demande explicite.
- Conserver les contrôles avant livraison et leurs preuves, exécutés hors GitHub Actions.
- Pour qualifier les scripts d’installation, créer un petit serveur Hetzner peu coûteux et temporaire. Tester sur cet hôte vierge, récupérer les preuves sans secrets, puis supprimer le serveur et vérifier sa suppression, y compris après un échec.
- Ne pas utiliser une installation existante ni le serveur permanent nora-tests pour ces essais d’installation. Ne jamais lancer un installateur destructif sur nora-dev ou l’hôte Nora.

## Première tranche native et web

- Développer et tester sur nora-dev ; le miroir local sert à la continuité et au push GitHub.
- Le frontend apps/web est un workspace TypeScript sans framework runtime ; réutiliser les visuels approuvés, pas des données métier fictives présentées comme réelles.
- Le navigateur appelle la passerelle de session ; ne jamais intégrer le jeton API dans le JS public ni permettre un proxy arbitraire vers l’API.
- Tester origine, cookie, usage unique et déconnexion après un changement d’authentification. Les liens d’accès sont des credentials temporaires : jamais en Git ou dans un rapport de test.
- Les tests PostgreSQL peuvent utiliser --no-build pour contrôler des artefacts déjà compilés sans changer leurs propriétaires ; garder leur base temporaire dédiée.
- Préserver les données /etc/nora et /var/lib/nora et les volumes lors des déploiements. Les limites mémoire/concurrence sont des réglages initiaux pour le serveur1Go.

## Spécifications et revue avant livraison

- Avant de modifier un parcours, établir son état réel puis écrire le périmètre,
  les contrats, les états d’erreur et les critères de réception dans docs/specs.
- Relier l’implémentation à un plan d’action concret. Ne pas ajouter de contrôle
  visible sans effet local ou service réellement raccordé.
- Le produit n’affiche aucune maquette en secours. Les routes et la navigation
  viennent du manifeste produit ; les designs historiques restent hors bundle.
- Après implémentation et tests, relire le diff et documenter les constats dans
  docs/reviews. Corriger les défauts bloquants avant publication ; distinguer
  une auto-revue d’une revue indépendante.
- Vérifier les images et la géométrie sur petit écran avec des données remplies,
  des noms longs et une réponse visible. Compter des routes ne suffit pas.

## Parcours et overlays
- Dans une vue existante, les actions Ajouter/Modifier/Connecter ouvrent un dialog visible, avec validation accessible et erreurs dans ce dialog. Ne jamais insérer un formulaire en fin de page après un clic.
- Une conversation existe au serveur avant son premier message. Son identifiant reste dans les URLs des écrans liés. Recharger, revenir des Prompts ou des réglages, et reprendre depuis le QG ne créent pas un autre fil.
- Distinguer les connexions fournisseurs, le défaut des nouveaux fils et le modèle propre à une conversation. Tester ces parcours de bout en bout, y compris depuis un navigateur sans stockage local.
