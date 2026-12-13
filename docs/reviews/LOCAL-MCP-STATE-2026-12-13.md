# État réel des MCP locaux — audit du 13 décembre 2026

Inventaire en lecture seule ; aucune nouvelle qualification d’exécution ni
activation de service. Cette note corrige la confusion entre unité installée,
service actif et raccordement au moteur dans l’explication précédente.

## Origine vérifiée

Le commit e11bb44 du 27 novembre 2026 crée les MCP locaux et l’architecture native.
Le commit 5f5456c du même jour livre l’installation Ubuntu. La preuve
[qualification/native/observers.json](../../qualification/native/observers.json),
datée du 27 novembre à 09:31 UTC, confirme deux observateurs qualifiés avec de vrais
clients non privilégiés : firewall (ufw-cli) et reverse-proxy (caddyfile-on-disk).
Ils lisent et préparent des aperçus ; apply=false dans les deux cas.

Le [README des unités](../../deploy/systemd/README.md) et le script
[configure.py](../../deploy/ubuntu/configure.py) expliquent l’arrêt par défaut
sur le petit hôte pour limiter la mémoire et le fonctionnement à la demande.
L’observateur lit l’état via des commandes fixes et un socket protégé ; le client
MCP ne reçoit pas pour autant un shell privilégié.

## Constat actuel sur nora-dev

Trois dossiers MCP existent dans mcps/ : firewall, reverse-proxy et automations.

| Composant | Preuve actuelle | Raccordement à Nora |
| --- | --- | --- |
| Caddy / reverse-proxy | Unité observateur installée, inactive/dead et disabled ; exécutable encore présent dans la première release native ; socket absent. Caddy lui-même actif. | Catalogue visible depuis ca6e4cd, deux outils déclarés, pas de pont moteur. |
| Pare-feu UFW / firewall | Unité observateur installée, inactive/dead et disabled ; exécutable encore présent dans la première release native ; socket absent. | Même situation d’observateur que Caddy, pas encore dans le catalogue local affiché. |
| Automatisations | nora-automations.service actif/enabled ; adaptateurs MCP stdio déployés et outils applicatifs présents dans compose.ts. | Les fonctions métier sont raccordées via les outils dynamiques Nora ; le MCP stdio indépendant n’a pas à rester ouvert. |

Les deux unités d’observation pointent encore sur l’ancienne installation native
du 27 novembre ; leur activation et leur intégration à la Nora actuelle doivent être
qualifiées avant d’être annoncées disponibles. Le groupe du processus nora-web
ne contient actuellement aucun groupe de lecture des observateurs. Les MCP
natifs directs de Codex restent bloqués par la politique du moteur ; un démarrage
systemd seul ne constituerait donc pas un raccordement.

Hors MCP, l’unité de transcription vocale native est également inactive/disabled.
Ce seul constat ne qualifie ni n’invalide le parcours micro web ; il faut examiner
ce parcours séparément si demandé. admin-core est une bibliothèque partagée,
pas un quatrième MCP.

## Correction de formulation

« L’observateur n’a jamais été installé » était faux : les unités et exécutables
sont présents et une qualification antérieure existe. L’état correct est
« installé et historiquement testé, actuellement arrêté/désactivé et non raccordé
à la façade du modèle ». Le lot ca6e4cd n’a ni installé ni activé ces observateurs.
Le champ observerDeployed=false de sa preuve désigne l’absence de déploiement
par ce lot, pas une preuve d’absence des unités historiques.
