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


## Déploiement de l'horloge
Avant toute mise à jour des exécuteurs, arrêter nora-automations, puis vérifier
l'absence de run actif et sauvegarder l'état privé/la base. Les scripts de
déploiement refusent une horloge active. Déployer API/broker/worker/gateway/web
compatibles, appliquer deploy/ubuntu/update-product-routes.py si les routes
ont changé, puis exécuter deploy/ubuntu/deploy-automations.py en opérateur root.
Ce dernier installe le MCP local et l'unité d'horloge, sans créer de tâche.
Contrôler le service et qualifier via scripts/qualify-automations.py : fixture
script seule, aucun appel LLM, archive du fil puis retrait de la tâche synthétique.
Le contrôle natif/script ne remplace pas l'installation sur une seconde VM.


Les événements internes sont émis par la migration017 et routés par la même
horloge. Vérification live : scripts/qualify-events.py (root), deux scripts
fermés, chaîne A→B puis cycle B→A refusé, zéro appel LLM. Les fixtures sont
archivées puis retirées sous garde, les sessions QA révoquées. La compatibilité
refuse un retour à un ancien binaire dès qu’existent règles, runs événementiels
ou tâches sans minuteur. Aucun webhook public n’est installé.


## Déploiement des webhooks
NORA_WEBHOOK_KEY_FILE est configuré pour l’API par deploy-runtime.py et configure.py,
clé /var/lib/nora/webhooks/master-key privée0600, répertoire0700 nora-api. Ne
jamais recréer/remplacer ce fichier pour une simple mise à jour : les signatures
existantes en dépendent. L’inclure dans les sauvegardes privées, pas Git.
Migration018 et API/worker/gateway/web compatibles avant exposition Caddy ;
deploy/ubuntu/update-webhook-route.py ajoute uniquement /hooks/* vers loopback
avec limite32768, sauvegarde/validation/reload et restauration du site en cas d’erreur.
Garder les règles, authentifications, headers et autres proxies existants.
Qualification opérateur : scripts/qualify-webhooks.py, HTTPS signé → script fermé,
zéro LLM, fixtures archivées/retirées et QA révoquée. Exécution root requise pour
les contrôles privés, sans imprimer de clé/cookie/payload.


## Push/PWA
web-push4.0.0 est épinglé (déclarations3.6.4 compatibles avec les fonctions utilisées).
La passerelle lance un dispatcher borné après listen et l'arrête avec son service.
Clé privée /var/lib/nora/web/push-vapid.json, nora-web0600 ; NORA_PUSH_KEY_FILE
dans web.env, générée une fois par deploy-gateway/configure, sans écraser un état
existant. L'inclure dans la sauvegarde privée. Le maître ne part ni à l'API ni
au moteur. Seule la clé publique est envoyée au navigateur.

Migration019, API/gateway compatibles, UI /notifications, manifest et /sw.js ;
mettre à jour le matcher produit Caddy avec update-product-routes.py. Le SW n'a
pas de cache privé ou fetch handler ; changements de JS vus au prochain chargement.
Tester par scripts/qualify-notifications.py en opérateur root : profil UUID aléatoire,
tâche script notify=true, centre/CAS/lecture/isolement, zéro LLM et zéro appareil
réel contacté, nettoyage borné. Ne jamais activer un abonnement réel pendant les
tests automatisés. L'affichage réel se valide sur le téléphone par l'utilisateur.
