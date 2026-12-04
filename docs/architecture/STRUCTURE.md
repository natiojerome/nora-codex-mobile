# Structure cible du monorepo

Décisions validées avec Jérôme les 26 et 27 novembre 2026. Ce document décrit
la cible ; l’existence d’un dossier ne prouve pas une fonction terminée.

```text
nora/
├── README.md
├── AGENTS.md
├── package.json                    # npm workspaces
├── package-lock.json
├── tsconfig.base.json              # règles TypeScript communes
├── .env.example                    # paramètres sans secrets
├── .github/workflows/ci.yml
│
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── features/
│   │   │   │   ├── conversation/
│   │   │   │   ├── projects/
│   │   │   │   ├── missions/
│   │   │   │   ├── agents/
│   │   │   │   ├── automations/
│   │   │   │   ├── skills/
│   │   │   │   ├── connections/
│   │   │   │   └── settings/
│   │   │   ├── components/
│   │   │   ├── voice/
│   │   │   ├── notifications/
│   │   │   ├── accessibility/
│   │   │   └── styles/
│   │   ├── public/
│   │   └── tests/
│   ├── mobile/                     # Capacitor, frontend partagé
│   │   ├── capacitor.config.ts
│   │   ├── android/
│   │   └── ios/
│   ├── api/
│   │   ├── src/{routes,auth,events}/
│   │   ├── src/main.ts
│   │   └── tests/
│   └── worker/
│       ├── src/{execution,recovery}/
│       ├── src/main.ts
│       └── tests/
│
├── packages/
│   ├── contracts/
│   ├── core/
│   ├── application/
│   ├── queue/
│   ├── storage-postgres/{src,migrations}/
│   ├── workspaces/
│   ├── engine-codex/
│   ├── model-routing/
│   ├── delegation/
│   ├── skills/
│   ├── mcp-client/
│   ├── voice/
│   ├── notifications/
│   ├── observability/
│   └── admin-core/                 # primitives locales communes aux MCP
│
├── services/
│   └── automations/
│       ├── src/{domain,application}/
│       ├── src/triggers/{schedule,webhook,internal-event,manual}/
│       ├── src/{workflows,dispatch,storage,http}/
│       ├── src/main.ts
│       ├── migrations/
│       └── tests/
│
├── mcps/
│   ├── firewall/
│   │   ├── src/                    # outils, plans et adaptateur UFW
│   │   ├── executor/               # mutations futures, droits restreints
│   │   ├── deploy/
│   │   └── tests/
│   ├── reverse-proxy/
│   │   ├── src/                    # outils, plans et adaptateur Caddy
│   │   ├── executor/
│   │   ├── deploy/
│   │   └── tests/
│   └── automations/
│       ├── src/{tools,client}/
│       ├── src/main.ts
│       └── tests/
│
├── profile/
│   ├── AGENTS.md
│   ├── agents/
│   └── skills/<skill>/{SKILL.md,scripts,references}/
├── workflows/{schemas,templates,examples}/
├── deploy/
│   ├── ubuntu/{install.sh,update.sh,doctor.sh,lib}/
│   ├── systemd/
│   ├── caddy/
│   ├── ufw/
│   ├── postgres/compose.yaml
│   └── security/
├── scripts/
├── tests/{integration,end-to-end,fixtures}/
├── qualification/
├── docs/{architecture,contracts,installation,operations}/
└── design/
```

Chaque package implémenté a ses exports, ses dépendances explicites et ses
commandes. Un MCP ne dépend pas des détails d’un autre. Le métier reste séparé
des frameworks, des fournisseurs et des transports. Ajouter une abstraction
seulement lorsqu’une responsabilité réelle la justifie.

## Transition depuis le socle 0.1

Le backend déjà qualifié reste dans `server/` pendant l’introduction du monorepo.
Il sera déplacé par lots testés vers `apps/` et `packages/`, en conservant les
contrats et les données. Les premiers workspaces effectifs sont `admin-core`,
`firewall` et `reverse-proxy`. Les tests transversaux restent dans `tests/`.
Ne pas créer maintenant tous les dossiers futurs vides.

Les fichiers profil actuels, notamment `profile/instructions.md`, restent lus
par le moteur tant que leur migration n’a pas été implémentée et testée. Aucun
changement de chemin ou de format des données n’est implicite.

## Déploiement sur l’Ubuntu existant

```text
/opt/nora/                          code et builds
/etc/nora/                          configuration et secrets hors Git
/var/lib/nora/
├── codex/                          sessions natives et configuration moteur
├── automations/                    état éventuel hors SQL
├── firewall/                       futur état durable de ce MCP
└── reverse-proxy/                  futur état durable de ce MCP
/srv/nora/projects/<projet>/
├── AGENTS.md
├── .agents/skills/<skill>/SKILL.md
├── fichiers du projet
└── compose.yaml                    facultatif
/run/nora-firewall/observer.sock
/run/nora-reverse-proxy/observer.sock
/etc/caddy/
/etc/systemd/system/
volume PostgreSQL dédié             file et état d’exécution local
journald                            journaux bornés, sans secrets
```

Nora, Node.js, Codex et Caddy sont natifs. PostgreSQL utilise Docker. Les projets
peuvent être natifs, utiliser leurs environnements ou Docker, sans imbrication
imposée. Les services de données partagées restent sur nora-mcps. Voir
[l’architecture réseau et système](../ARCHITECTURE-SERVEUR.md).

## Ordre des lots

1. Documentation et workspaces ; MCP distincts : observation et aperçus.
2. Exécuteurs de mutation, état/audit durables, verrouillage, idempotence,
   réconciliation et retour arrière ; qualification isolée.
3. Installation native Ubuntu complète : dépendances, services, PostgreSQL,
   Caddy, UFW et diagnostic ; préserver services et accès SSH existants.
4. Première tranche mobile et données MCP ; voix, notifications, délégation,
   routage de modèles et automatisations par lots vérifiables.

Les sauvegardes du harness restent reportées conformément à la décision de Jérôme.

## Environnement dédié de développement et de test

Jérôme a décidé de poursuivre les travaux exécutables sur un nouveau serveur
Hetzner propre à ce projet. Voir [le cadrage de cette machine](../../infra/dev/README.md).
Le serveur dédié nora-dev est provisionné et accessible ; Nora est publiée sur
https://dev.natio.re/. Développement/tests sur ce serveur, miroir local pour le push.
Aucune migration de services existants n’est implicite.


## Tranche horaire du 1 décembre 2026
MCP effectif supplémentaire : mcps/automations, exports et dépendances propres.
L'horloge autonome est server/app/automations.ts pendant la transition ; domaine
calendaire pur server/core/schedule.ts, outbox/application et stockage PostgreSQL
séparés. Exécuteur déterministe fermé dans server/modules/automation-scripts.
Aucun déplacement du backend vers services/ ni dossier futur vide créé.

## Bootstrap natif

install.sh à la racine est l’entrée publique canonique ; deploy/ubuntu/bootstrap.py
réalise le téléchargement GitHub contrôlé. deploy/ubuntu/bootstrap.sh reste un
wrapper de compatibilité local. native_install.py orchestre construction, état
et services ; native_services.py décrit les unités ; platform_check.py contient
les conditions Ubuntu/AppArmor ; public_origin.py valide et rend les origines/Caddy ;
change-origin.py fournit la commande d’adresse avec journal et sauvegarde.
Les helpers sont stdlib Python ; aucun framework d’installation supplémentaire.
Les contrôles root et les constructions sans privilèges ont des arbres distincts.

L’ancienne configure.py reste historique ; install-native.sh utilise désormais
native_install.py. Les mises à jour d’installations existantes restent séparées
du bootstrap initial. L’état applicatif ne réside pas dans les releases.
