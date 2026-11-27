# Architecture serveur cible — 27 novembre 2026

Décision de déploiement : Ubuntu existant, Nora/Node.js/Codex et Caddy natifs,
PostgreSQL conteneurisé. Docker est disponible pour les projets qui en ont besoin,
sans être obligatoire. Cette cible remplace le tout-Compose comme installation
par défaut. Une première installation native est désormais implémentée et qualifiée sur
nora-dev ; voir deploy/ubuntu/README.md et les preuves qualification/native.
Aucun service hôte n’a été installé ou migré pour documenter cette décision.

```mermaid
flowchart TD
  Clients[Mobile / tablette / navigateur] -->|HTTPS| Caddy
  subgraph Host[Serveur Ubuntu existant]
    UFW[UFW : politique entrante et accès SSH conservé]
    Caddy[Caddy natif : HTTPS et reverse proxy]
    Caddy --> UI[Frontend compilé : fichiers statiques]
    Caddy --> API[API Node.js : loopback, service systemd]
    API --> PG[(PostgreSQL Docker : port loopback)]
    PG --> Worker[Workers Node.js : services systemd]
    Worker --> Codex[Codex app-server : processus natifs supervisés]
    Codex --> Files[Workspaces : Git, AGENTS.md, skills/SKILL.md]
    Codex --> Native[Projet natif : outils locaux / environnement dédié]
    Codex --> Optional[Projet Docker : conteneurs facultatifs de l’hôte]
  end
  Worker -. intégrations à raccorder .-> MCP[Serveur nora-mcps séparé : données partagées]
  Codex --> Providers[Fournisseurs LLM configurés]
```

## Services et données

- Caddy sert le frontend et transmet les routes API au backend sur
  `127.0.0.1:8787`. L’authentification reste la responsabilité de Nora ; HTTPS
  ne remplace pas les sessions et permissions de l’application mobile.
- API et workers démarrent avec systemd, sans exécuter le moteur en root.
  Les arrêts doivent terminer le groupe de processus des agents. Les limites
  de ressources et de concurrence restent explicites.
- PostgreSQL conserve file, tentatives, baux et checkpoints locaux. Le port
  conteneur sera publié uniquement en loopback pour les processus natifs.
  Les rôles de migration et d’exécution restent séparés.
- Mémoire, projets et conversations partagés restent sur nora-mcps. La base
  locale d’exécution ne remplace pas ces services. Leur raccordement reste à faire.
- Les projets peuvent utiliser des outils natifs, des environnements propres
  (venv, dépendances locales) ou Docker Compose. Aucune conteneurisation systématique.
- Les conteneurs sont ceux de l’hôte, sans Docker-in-Docker. L’API publique
  n’obtient pas un accès Docker ; l’accès d’exécution doit être explicite et qualifié.
  Un accès au daemon Docker rootful confère des droits très étendus sur l’hôte.
- Conserver la sandbox Codex et qualifier son fonctionnement sous systemd.
  Les tests du déploiement tout-Compose ne prouvent pas cette nouvelle installation.

## Arborescence cible

```text
/opt/nora/                    code versionné et builds, administrés par l’installateur
/etc/nora/                    configuration et secrets hors Git
/var/lib/nora/                état local, profil et sessions du moteur
/srv/nora/projects/<projet>/  fichiers, Git, AGENTS.md, skills et environnements
/etc/caddy/                  configuration du reverse proxy
journald                     journaux des services, sans secrets
volume PostgreSQL dédié      état durable de la file
```

Les comptes de service et groupes donnent les accès nécessaires sans chmod 777
ni modification récursive des propriétaires de projets existants. Caddy accède
seulement au build public, pas aux workspaces ou secrets. La séparation entre
superviseur et moteur doit préserver la confidentialité des credentials SQL/API.
Les sauvegardes restent une étape séparée, déjà reportée par Jérôme.

## Contrat du futur installateur

1. Inventorier Ubuntu, les versions et services présents, les ports et règles
   existantes. Détecter les incompatibilités sans écraser une installation.
2. Installer ou réutiliser Docker Engine + Compose, Node.js compatible, Codex CLI
   versionné, Caddy et UFW ; ajouter Git, certificats et prérequis de la sandbox.
3. Préparer les comptes, répertoires, secrets et permissions ; construire Nora.
4. Démarrer PostgreSQL avec stockage durable, appliquer les migrations, installer
   les unités systemd API/worker, puis vérifier leur santé.
5. Ajouter un site Caddy pour le domaine fourni, vérifier sa configuration avant
   rechargement et contrôler DNS et disponibilité des ports avant HTTPS public.
6. Préserver le port SSH réellement utilisé et les règles existantes avant toute
   activation UFW. Autoriser HTTP/HTTPS. Ne pas publier API ou SQL sur Internet.
7. Vérifier aussi les ports Docker : leurs publications peuvent contourner UFW.
   Les ports de projets restent en loopback derrière Caddy sauf exposition explicite.
8. Tester accès authentifié, mission, arrêt/reprise, permissions et redémarrage.
   Une relance doit préserver configuration et données ; ne pas redémarrer les
   autres projets ni modifier leur configuration implicitement.

Sources : [Caddy reverse proxy](https://caddyserver.com/docs/quick-starts/reverse-proxy),
[Docker et pare-feu](https://docs.docker.com/engine/network/packet-filtering-firewalls/).

## Administration locale par MCP

Deux MCP locaux indépendants piloteront UFW (`nora-firewall`) et Caddy
(`nora-reverse-proxy`). Chacun aura ses permissions, son exécuteur privilégié
restreint et son cycle de vie. Les futurs skills pourront coordonner leurs
outils. Voir [les contrats des MCP locaux](MCP-ADMIN-LOCAL.md).
La lecture et les aperçus sont implémentés, avec observateurs qualifiés sous
systemd. Les mutations et leur audit restent à implémenter.
