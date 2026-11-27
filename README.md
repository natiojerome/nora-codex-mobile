# Nora — socle du harness portable

Assistante mobile autour de Codex CLI : données partagées par MCP, workspaces et
skills locaux, moteur derrière un adaptateur. **Version 0.1 : backend fonctionnel ;
interfaces web/mobile encore à réaliser.** Les 108 écrans validés sont conservés
dans [le dossier design](design/interfaces-detaillees/README.md).

## Environnement de validation UI

[dev.natio.re](https://dev.natio.re) sur le serveur dédié nora-dev : HTTPS vérifié,
message d’accueil temporaire. Le frontend Neo Nora reste à implémenter.
[Configuration et preuves](infra/dev/README.md).

## Architecture et premier lot MCP locaux

- [Structure complète retenue](docs/architecture/STRUCTURE.md).
- [Automatisations horaires et événementielles, avec ou sans LLM](docs/architecture/AUTOMATISATIONS.md).
- [État livré et fonctionnalités restantes](docs/architecture/ETAT-IMPLEMENTATION.md).
- Deux MCP stdio indépendants : [UFW](mcps/firewall/README.md) et [Caddy](mcps/reverse-proxy/README.md).
  Observation et aperçus uniquement ; aucune modification du serveur exposée.
- Premier diagnostic natif : `bash deploy/ubuntu/doctor.sh` (lecture seule).

## Disponible

- API HTTP authentifiée pour soumettre, consulter, annuler, reprendre et réconcilier une mission.
- File PostgreSQL persistante ; missions et tentatives distinctes, checkpoints et journal d'événements.
- Capacité globale configurée en base, verrous par workspace/session et protection contre les workers périmés.
- Reprises bornées en lecture seule ; écriture d'issue incertaine soumise à réconciliation explicite.
- Adaptateur Codex app-server 0.167.0 : exécution, reprise native d'un fil, interruption et refus des validations non prises en charge.
- Déploiement Docker Compose pour Ubuntu : API, worker, PostgreSQL et migrations.
- Code TypeScript strict, frontières de dépendances contrôlées et tests reproductibles.

Les services Mémoire, Projets, Conversations, Coffre, Mail et Recherche existent
séparément dans `nora-mcps`. **Leur raccordement à ce backend n'est pas livré ici.**
Pas encore de voix mobile, notifications push, délégation native, routage automatique
des modèles, routines ou workflow événementiel. Les capacités exposées par l'API
indiquent ces écarts ; ce socle ne prétend pas couvrir toutes les fonctions Codex.

## Installation Ubuntu

**Cible révisée le 27 novembre :** Nora/Node.js/Codex natifs avec systemd, Caddy
et UFW ; PostgreSQL Docker et conteneurs de projets facultatifs. Voir
[l’architecture serveur](docs/ARCHITECTURE-SERVEUR.md). Le script ci-dessous
correspond encore au socle tout-Compose précédemment qualifié ; son adaptation
native n’est pas encore livrée.

Prérequis : Git, Python3, AppArmor (apparmor_parser), Docker Engine et le plugin Docker Compose. Le dépôt est
privé : autoriser son accès GitHub sur le serveur, sans placer de token dans l'URL.

```bash
git clone https://github.com/natiojerome/nora-codex-mobile.git
cd nora-codex-mobile
sudo bash scripts/install-ubuntu.sh
```

Puis connecter explicitement cette installation Codex :

```bash
sudo docker compose run --rm --no-deps worker codex login --device-auth
```

L'API écoute par défaut uniquement sur `127.0.0.1:8787`. PostgreSQL n'est pas
publié sur l'hôte. Le jeton API et les mots de passe sont générés localement et
exclus de Git ; l'installateur les préserve lorsqu'il est relancé.

[Installation, première mission et exploitation](deploy/UBUNTU.md).

## Développement

[Organisation des modules et règles d’extension](docs/DEVELOPPEMENT.md).

Node22.18+ pour le développement ; image de déploiement Node24 épinglée.

```bash
npm ci --include=dev --ignore-scripts
npm run check
npm run format:check
npm run build
npm test
docker pull postgres:18.4-bookworm
npm run test:postgres
```

`npm test` ne démarre pas de base et ignore la suite PostgreSQL si aucune URL de
test n'est fournie. `test:postgres` lance cette suite dans son propre conteneur
temporaire, sur un port loopback aléatoire et avec mémoire/CPU bornés, puis le retire.
Ne jamais pointer ces scénarios vers une base existante. Les essais modèle réels
sont séparés et ne sont pas déclenchés par les tests ordinaires ou la CI.

## Organisation

```text
server/contracts/                 objets et ports indépendants du moteur
server/core/                      politiques métier pures
server/application/               commandes de mission et worker
server/modules/storage/           PostgreSQL et résolution des workspaces
server/modules/engines/codex/      protocole NDJSON et adaptateur app-server
server/interfaces/http/           API et validation des entrées
server/app/                       configuration, composition et points d'entrée
profile/                          instructions portables
scripts/                          contrôles, tests et installation
tests/                            invariants, transport, SQL et HTTP
deploy/                           exploitation Ubuntu
```

[Architecture retenue](docs/ARCHITECTURE-PROPOSEE.md) ·
[Contrat API](docs/API.md) · [Qualifications](docs/QUALIFICATION.md) ·
[Sécurité et limites](docs/SECURITE.md).

Les scripts `qualification/voice` documentent un essai vocal historique distinct,
pas une fonctionnalité de ce backend. Les ZIP, caches et artefacts intermédiaires
sont régénérables et exclus de Git ; les sources des visuels et les PDF restent versionnés.
