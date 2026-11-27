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
- Les essais modèle réels sont opt-in ; vérifier leur budget/fournisseur avant appel. Ils ne tournent pas en CI.
- Conserver les profils AppArmor/seccomp du worker et qualifier les commandes natives après leur modification ; ne pas contourner silencieusement le sandbox.
- L'état local et les credentials restent hors Git. Les données MCP et les anciennes installations ne sont pas migrées implicitement.
- Mettre à jour docs/QUALIFICATION.md et l'état du cadrage en distinguant code livré, intégrations qualifiées et fonctions encore à réaliser.

## Transition monorepo

- La structure cible est docs/architecture/STRUCTURE.md ; les automatisations sont définies dans docs/architecture/AUTOMATISATIONS.md.
- Workspaces initiaux : packages/admin-core, mcps/firewall et mcps/reverse-proxy. Chaque package déclare ses dépendances et ses exports ; pas d’import source entre workspaces.
- npm run check et npm run build construisent les workspaces avant de contrôler le backend existant. Ne pas déplacer server/ sans un lot de migration dédié.
- Les MCP locaux actuels ne font que lire et préparer des aperçus non exécutables. Ne pas exposer une mutation tant que son audit, verrouillage, idempotence et retour arrière ne sont pas qualifiés.
- Les unités natives d’observation sont des modèles non déployés. Le diagnostic Ubuntu est en lecture seule ; l’installation native complète reste à qualifier.
