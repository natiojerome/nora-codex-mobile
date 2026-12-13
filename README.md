# Nora — socle du harness portable

Assistante mobile autour de Codex CLI : données partagées par MCP, workspaces et
skills locaux, moteur derrière un adaptateur. **L’interface expose 40 routes produit
utilisables, sans maquette ni contrôle non raccordé.** Les fonctions locales
annoncent leur portée ; les services futurs sont absents de la navigation.

[Interface](https://dev.natio.re/) · [Spécification UI](docs/specs/UI-OPERATIONNELLE.md) ·
[État actuel et audit](docs/BILAN-2026-12-08.md) · [Plan d’intégration](docs/PLAN-INTEGRATION.md) · [Revue](docs/reviews/REVUE-NETTOYAGE-UI.md) ·
[Design Onde et implémentation](docs/specs/IMPLEMENTATION-ONDE.md).
Onde est la référence validée et le thème produit actif. Les propositions de design
antérieures et le lab de comparaison restent dans design/, hors bundle produit.

## Environnement de validation UI

[dev.natio.re](https://dev.natio.re) sur le serveur dédié nora-dev : HTTPS vérifié,
interface Nora publiée. [L’onboarding du compte MCP](docs/ONBOARDING.md) permet
de créer un compte ou de se connecter directement dans Nora, sans quitter l’application. Le lien privé prépare
le premier rattachement ; l’accès aux missions exige ensuite le compte propriétaire.
L’onboarding continue avec le [fournisseur, le modèle et les préférences](docs/ENGINE-SETUP.md) :
ChatGPT, OpenAI API ou OpenRouter. La connexion au compte MCP ne suffit pas.
[Configuration et preuves](infra/dev/README.md).

## Données MCP raccordées

[Projets et connexions](docs/PROJECTS-DATA.md) : vrais projets du compte, fiches,
objectifs, tâches, blocages et décisions ; créations idempotentes et mises à jour
versionnées. Les conversations sont sauvegardées automatiquement sur le MCP connecté,
y compris le rattrapage des fils locaux ; chaque profil garde ses accès et données.
Depuis une conversation du compte, **Poursuivre dans Nora** ouvre un aperçu puis
un fil exécutable avec historique borné, sans republier les anciens messages.
[Reprise et limites](docs/specs/REPRISE-CONVERSATIONS-MCP.md) : pièces jointes non
importées, pas de fusion automatique. Les outils MCP autorisés au modèle se sélectionnent séparément dans les connexions.
Projets, Mémoire et Conversations sont obligatoires pour les usages applicatifs ;
le Coffre et les serveurs ajoutés restent facultatifs.

## Projets et workspaces

Depuis une fiche projet, une nouvelle conversation reçoit un workspace dédié et un
AGENTS.md initial portable. Le lien et le modèle du fil persistent côté serveur ;
les anciens fils restent en place. Le mode d’exécution se configure dans la fiche
principale et peut être modifié pour chaque conversation.
[Contrat et limites](docs/specs/PROJETS-WORKSPACES-CONVERSATIONS.md).

## Personnalité et réponses

[Profil principal](https://dev.natio.re/agents?agent=principal) : héritage installation,
projet et conversation ; profil Markdown et langue/ton/niveau de détail. Chaque nouvelle
mission fige sa version côté serveur ; les reprises conservent ce snapshot. Export portable,
conflits relus avant remplacement, aucun droit d’exécution supplémentaire.
[Spécification](docs/specs/PERSONNALITES-PREFERENCES.md).

## Équipe de développement

Depuis `/agents`, configure les personnalités, la disponibilité et les skills des
sept spécialistes, dont Iris pour le design. Tu échanges avec Nora : elle confie
un lot de demandes indépendantes, attend sans bloquer la file, puis reprend avec
les rapports. Le suivi reste dans la conversation ; aucun chat enfant ni sauvegarde
MCP supplémentaire. Modèle hérité, fixe ou gratuit strict ; permissions bornées par le parent, pas de
repli payant automatique.
[Spec et limites](docs/specs/DELEGATION-EQUIPE-DEV.md) ·
[Profils et skills portables](teams/development/manifest.json).

## Skills natifs

Le [catalogue Skills](docs/specs/SKILLS-NATIFS.md) lit les fichiers découverts par
Codex et permet leur activation persistante depuis `/skills`. Recherche et filtres
locaux, conflits détectés et relecture après une modification incertaine.
La [création et l’import local](docs/specs/CREATION-IMPORT-SKILLS.md) passent par un aperçu,
une portée installation/projet et une installation sans remplacement. Les ressources sont
conservées et les scripts ne sont pas exécutés. L’utilisation effective par un LLM reste à qualifier.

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
- Installation native Ubuntu : API/worker/passerelle sous systemd, PostgreSQL Docker, Caddy et UFW.
- Interface Onde : 40 routes produit, conversations, projets, équipe et réglages en overlays.
- Code TypeScript strict, frontières de dépendances contrôlées et tests reproductibles.

Les services de données restent séparés dans nora-mcps. Conversations sauvegardées
automatiquement. Les outils MCP se sélectionnent explicitement ; le Coffre n’a
aucun outil autorisé au modèle par défaut. Dictée native ChatGPT, équipe
de sept spécialistes et délégation durable sont raccordées au harness. Modèle
hérité, fixe ou gratuit strict par spécialiste, quotas source et limites de
départs de runs API par profil : [contrat](docs/specs/ROUTAGE-QUOTAS-BUDGETS.md).
Pas de plafond monétaire garanti, de fallback payant automatique,
de voix continue à ce stade.
Les règles événementielles internes sont raccordées aux tâches existantes.
Les sous-agents natifs Codex restent désactivés ; Nora orchestre les sous-runs.

## Installation Ubuntu native

Sur un serveur vierge Ubuntu 24.04 x86_64 avec curl et sudo, [commande testée sur Hetzner](docs/reviews/INSTALLATION-CLI-2026-12-13.md) en 3 min 09 s.

    curl -fsSL https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | sudo bash

Après le succès, lire en privé le lien à usage unique avec `sudo cat /etc/nora/owner-link-prive`. Le premier compte associé reçoit les droits des MCP locaux.

### Variante pour une image minimale sans curl

Cible Ubuntu 22.04+ (amd64/arm64), avec dépôts actifs et accès administrateur.
Le domaine est facultatif : Nora détecte l’IP publique et configure HTTPS.
Ports80/443 joignables requis pour le certificat ; état réel des versions testées dans docs/QUALIFICATION.md.

    sudo bash -c 'set -euo pipefail; apt-get update -qq; apt-get install -y ca-certificates curl; curl -fsSL --proto "=https" https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | bash'

Le bootstrap public télécharge une révision GitHub vérifiée, installe les dépendances
et les services, puis prépare l’accès à l’onboarding. Le dépôt est public : aucun
compte ou jeton GitHub n’est requis pour installer Nora. Le script canonique
[install.sh](install.sh) est à la racine du dépôt et fonctionne sans dev.natio.re.
Les forks privés peuvent utiliser NORA_GITHUB_TOKEN_FILE.

Node/Codex/Caddy et services systemd natifs ; PostgreSQL dans Docker. API et base
restent en loopback. Aucun compte MCP, fournisseur ou projet utilisateur n’est importé.
Termine ton compte MCP et ton fournisseur depuis Nora.

Changement ultérieur d’adresse, sans réinstaller :

    sudo nora-server address https://nora.votre-domaine

[Guide d’installation, reprise et exploitation](deploy/ubuntu/README.md).
L’ancien déploiement tout-Compose reste une [option historique](deploy/UBUNTU.md).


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
sont séparés et ne sont pas déclenchés par les tests ordinaires ou une automatisation GitHub.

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


## Navigation Onde

[Projets](https://dev.natio.re/projets) · [Conversations](https://dev.natio.re/conversations) ·
[Prompts](https://dev.natio.re/prompts) · [Fournisseurs](https://dev.natio.re/reglages/fournisseurs).
URLs lisibles, anciens favoris compatibles ; sidebar et contexte adaptés au desktop.
Contrat : [URLs et desktop](docs/specs/URLS-ET-DESKTOP.md).


## Tâches récurrentes
Menu Tâches : créer/modifier en overlay, horaires et fuseaux explicites, pause,
reprise, exécution immédiate, archive et historique. Conversation choisie, modèle
fixe pour une demande à Nora ou script livré de résumé du dossier sans LLM.
Lecture seule dans cette tranche ; calendrier sans chevauchement ni rafale après
panne, limites de file/API conservées. Résultats non lus signalés localement ;
pas de push ou de shell utilisateur. Horloge indépendante :
npm run start:automations, unité nora-automations.service.
[MCP réutilisable](mcps/automations/README.md) ·
[Spec](docs/specs/TACHES-RECURRENTES.md).


Tranche événements internes : règles par profil dans Tâches → Règles et MCP,
fin logique de mission/conversation ou tâche vers tâche existante, tâches sans
minuteur, historique des refus et limites de causalité. Voir
[le contrat événementiel](docs/specs/EVENEMENTS-INTERNES.md). Workflows libres et nouveaux protocoles restent futurs.


2 décembre — Webhooks Standard/GitHub entrants : sources par profil, clés humaines
privées, signatures, déduplication et réception bornée vers règles/file existantes.
UI /taches onglet Webhooks, MCP lecture sans secrets. Métadonnées type/ID seulement ;
aucun corps transmis au modèle, pas d’abonnement externe créé automatiquement.
Voir docs/specs/WEBHOOKS-ENTRANTS.md.


2 décembre — Centre de notifications par profil et Web Push opt-in, PWA sans
cache privé, liens vers le bon fil, préférences et reprise bornée. Aucun message
de chat dans les alertes OS ; activation et test humain par appareil requis.
La validation sur téléphone réel reste distincte des tests synthétiques et
de l’acceptation par le fournisseur push. Voir docs/specs/NOTIFICATIONS-PUSH.md.

### Synchronisation et tests d’installation

GitHub synchronise le dépôt ; aucun workflow GitHub Actions n’est utilisé.
Les contrôles avant livraison restent décrits dans [la qualification](docs/QUALIFICATION.md).
Les installateurs se qualifient sur un petit serveur Hetzner temporaire, supprimé
après récupération des preuves, y compris après un échec.
