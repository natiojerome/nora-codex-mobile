# Organisation du code

Le point d’entrée est `server/app/compose.ts`. Les dépendances y sont assemblées
explicitement ; les services métier ne créent ni pool SQL ni processus Codex.

| Répertoire | Responsabilité |
| --- | --- |
| `server/contracts/` | Types partagés, erreurs et ports des adaptateurs |
| `server/core/` | Politiques pures : permissions et reprises |
| `server/application/` | Cas d’usage et coordination du worker |
| `server/modules/storage/` | Workspaces locaux et persistance PostgreSQL |
| `server/modules/engines/codex/` | Protocole app-server et adaptation du moteur |
| `server/interfaces/http/` | Authentification, validation et traduction HTTP |
| `server/app/` | Configuration, composition et processus exécutables |
| `profile/` | Instructions portables du profil Nora |
| `deploy/` | Installation et limites d’exploitation |

`npm run check` contrôle les dépendances en plus du typage strict : le métier
ne peut pas importer un adaptateur, et un module ne peut pas importer un autre
module directement. Les échanges passent par les contrats.

## Faire évoluer le socle

Pour ajouter un moteur, implémenter `Engine` dans un nouveau module, déclarer
ses capacités réelles et le sélectionner dans la composition. Le moteur reçoit
un environnement filtré, un signal d’arrêt et des callbacks de checkpoint et
d’événement. Il ne modifie pas les tables de la file lui-même. Qualifier la
reprise, l’arrêt et l’isolation avec le vrai moteur avant de l’annoncer compatible.

Pour ajouter une entrée (interface web, événement ou routine), appeler les mêmes
cas d’usage que HTTP. Une nouvelle entrée doit préserver l’idempotence et les
politiques d’installation. Ne pas lancer de processus moteur depuis une route.

Pour faire évoluer SQL, ajouter une migration numérotée. Ne pas modifier une
migration déjà appliquée : le checksum l’interdit. Garder les mutations de mission,
de tentative et d’audit dans la même transaction ; conserver les contrôles du bail.

Les compétences `SKILL.md` et règles `AGENTS.md` restent des fichiers standards
du workspace. Les réglages du moteur restent dans son adaptateur/configuration ;
ils ne doivent pas devenir le format des données utilisateur partagées.

## Vérifier une modification

Exécuter `npm run check`, `npm run format:check`, `npm run build`, puis `npm test`.
Pour une modification SQL, HTTP ou worker, ajouter `npm run test:postgres`.
Pour une modification du déploiement ou de la sandbox, suivre
[la qualification de l’installation](QUALIFICATION.md). Les appels modèle réels
restent explicites ; ils ne font pas partie de la CI courante.
