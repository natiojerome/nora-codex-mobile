# Architecture portable du harness Nora — référence retenue

Architecture approuvée par Jérôme le 26 novembre 2026 (« Ok on part là dessus »).
Elle constitue la référence de développement ; le socle est livré et les modules
restants sont suivis dans [le plan actif](PLAN-INTEGRATION.md).
Les formats Nora ne sont pas présentés comme des standards inter-harness.
Le chantier Fichiers/Sauvegardes est reporté jusqu'à la mise en place de la
structure du harness, sur instruction de Jérôme. Les sauvegardes existantes
des services MCP continuent normalement.

## Intention

Conserver Codex CLI intact derrière un adaptateur ; Nora apporte l'interface,
le pilotage, l'ordonnancement durable et les politiques. Pouvoir remplacer le
moteur sans réécrire les données métier, les skills ou l'interface. Changer de
modèle/fournisseur et changer de harness sont deux opérations différentes.

## Responsabilités

| Couche | Responsabilités | Dépendances autorisées |
|---|---|---|
| Clients web/mobile | Voix, texte, fichiers, décisions et notifications | API Nora ; aucun accès direct à la base ou aux secrets serveur |
| API/application | Authentification, commandes utilisateur, lectures, événements temps réel et assemblage des cas d'usage | Contrats du domaine et adaptateurs injectés |
| Domaine/orchestration | Missions, choix d'agent, routage par capacités, file, budgets, reprises et validation des résultats | Contrats, jamais SDK Codex/SQL/MCP concret |
| Adaptateurs d'exécution | Codex d'abord, puis autres moteurs ; traduction des commandes/événements et capacités | Protocole public du moteur et contrats Nora |
| Services partagés | Projets, mémoire, conversations, coffre, Mail, Recherche | MCP, clés propres au compte/service/installation |
| Infrastructure locale | État d'exécution, workspaces, Git, horloge, stockage et processus | Interfaces de stockage et OS, assemblage explicite |

Une API et des workers dans un backend modulaire, déployable en un ensemble sur
Ubuntu. Pas de microservice par module. Un worker supervise les processus du
moteur, hors du processus qui sert l'interface ; l'arrêt d'un client ne termine
pas une mission. Les tenants partagés des MCP ne justifient pas un accès shell
mutualisé sur le même workspace : isoler comptes d'exécution, ressources et secrets.
Première cible proposée : une installation de harness par propriétaire, avec
plusieurs appareils connectés et services MCP mutualisés entre comptes.

## Organisation du dépôt source

```text
apps/
  web/                         interface commune
  mobile/                      intégrations Capacitor, audio et notifications
server/
  contracts/                   modèles métier et événements versionnés
  core/                        règles métier sans SDK ni stockage concret
  application/                 commandes, requêtes et coordination
  modules/
    orchestration/             file, jobs, tentatives, verrous et routage
    engines/codex/             adaptateur Codex, protocoles et correspondances
    data/mcp/                  clients des services de données existants
    voice/                     capture/transcription/synthèse interchangeables
    storage/                   repositories de l'état local
    git/                       dépôts, commits, push et reçus
    notifications/             push et liens vers résultats/décisions
  interfaces/                  HTTP, événements temps réel, commandes opérateur
  app/                         composition et points d'entrée API/worker
schemas/                       formats Nora documentés et versionnés
deploy/                        installation Ubuntu et exploitation
tests/                         contrats et scénarios critiques
```

Modules avec responsabilités explicites, sans registre universel ou framework
maison. Ajouter une abstraction lorsque deux usages ou une frontière réelle
la justifient ; ne pas construire plusieurs moteurs fictifs pour la démontrer.
TypeScript est proposé pour partager les contrats avec le web et réutiliser
l'expérience des MCP existants ; ce document ne fixe pas les versions de runtime.

## Répartition des données

- MCP Projets : projets, objectifs, tâches, blocages et décisions métier.
- MCP Mémoire : faits durables et préférences humaines avec provenance.
- MCP Conversations : historique utile, messages, résumés sourcés et références.
- MCP Coffre : secrets distants ; accès runtime limités et valeurs hors journaux.
- Local : jobs, tentatives, baux d'exécution, checkpoints, configuration et
  références vers les sessions natives, plus journaux techniques expurgés.
- Workspaces locaux : code, skills, Markdown, pièces jointes et livrables.
- État natif du moteur : conservé séparément, dans l'espace de l'adaptateur.

L'ordonnanceur conserve son état durable dans une base locale au serveur du harness.
PostgreSQL est proposé pour transactions, concurrence et réservation de jobs ;
ce n'est pas un accès SQL à la base distante des MCP. Commencer sans Redis dédié.
Une mission n'est pas une tentative : identité et résultat attendu restent stables
à travers les reprises. Une interruption d'issue inconnue demande réconciliation.

Le bail Conversations garantit qui peut enregistrer une réponse dans un fil ;
le bail de job garantit qui exécute une tentative. Ce sont deux responsabilités.
Un seul composant prend les décisions d'ordonnancement. Les sous-agents natifs
doivent être comptabilisés ou encadrés, sans deuxième queue cachée qui dépasse
les quotas. Les verrous de workspace restent distincts des baux de conversation.

## Contenus et préférences portables

```text
profile/                       réglages locaux portables, hors secrets
  preferences.json             options approuvées et schéma versionné
  instructions.md              comportement humain, lisible et exportable
agents/
  recherche/AGENTS.md           instructions du rôle
  recherche/agent.json          besoins/capacités et profil, schéma Nora
skills/
  analyser-document/SKILL.md    skill et ressources standard
workspaces/<id>/AGENTS.md       instructions propres au projet
workflows/*.json               intentions, conditions et étapes, schéma Nora
engines/codex/                  réglages spécifiques au moteur
state/                         état runtime non versionné dans Git
```

Les préférences exprimées et sourcées restent dans Mémoire. Les réglages explicites
d'exécution/interface (voix active, profil de coût, plafonds) sont typés et
versionnés dans preferences.json. Une suggestion issue de Mémoire ne remplace pas
silencieusement un réglage approuvé ; conserver source et portée de la valeur
effective et signaler un conflit. Pas de synchronisation implicite entre appareils.

Résolution proposée : défauts Nora → installation/utilisateur → projet → mission.
Les couches précises remplacent les préférences compatibles ; les restrictions
et plafonds imposés s'intersectent et ne peuvent être élargis par une instruction
de projet ou un Markdown. Une préférence n'est pas une autorisation d'outil.
Les politiques réelles sont contrôlées dans le code et par l'isolation du moteur.

Exemple : le profil « économique » exprime capacités et plafond ; l'adaptateur
sélectionne un modèle qualifié. Une option native d'effort reste dans la section
du moteur et ne devient pas une norme fictive pour tous les fournisseurs.

Agent Skills, AGENTS.md et MCP sont privilégiés lorsqu'ils sont pris en charge.
La découverte des fichiers et leur priorité varient selon le harness : un
adaptateur fournit les bons chemins ou produit une enveloppe minimale référencée,
sans réécrire les sources. Les rôles et workflows Nora ne sont pas des standards
universels ; leurs schémas ouverts et convertisseurs doivent être documentés.

## Frontière du moteur

Contrat d'intention : découvrir les capacités, ouvrir/reprendre une session,
soumettre une mission, écouter les événements, interrompre et répondre à une
demande d'autorisation lorsque le moteur l'expose. Les capacités optionnelles
peuvent être absentes ; ne pas imposer fork, audio ou sous-agents à tout moteur.

Codex : utiliser app-server et ses interfaces publiques exposées par la version
qualifiée. Le protocole documente notamment thread/start, thread/resume,
turn/start et turn/interrupt. Source officielle consultée :
https://learn.chatgpt.com/docs/app-server#api-overview
Ce constat n'établit pas que chaque fonction est disponible à l'identique dans
la version installée ou chez un autre fournisseur.

Un second harness compatible MCP peut retrouver les mêmes données autorisées ;
cela ne lui donne pas automatiquement notre UI, notre scheduler ou nos politiques.
Exporter un historique permet de reconstruire un contexte, sans transférer le
cache fournisseur, le raisonnement caché ou l'état interne d'une session.

## Validation de la portabilité

1. Un même dossier de skill et un même workspace chargés dans deux vrais harness.
2. Les mêmes données Projets/Mémoire/Conversations retrouvées avec des clés adaptées.
3. Une mission interrompue reprise sans dupliquer ses effets externes.
4. Un réglage non pris en charge expliqué explicitement, sans remplacement silencieux.
5. Les droits et budgets respectés avec tous les moteurs effectivement raccordés.

La construction du service de sauvegarde attendra la validation de ces chemins
et états. Aucun code du harness ni nouvelle migration n'est exécuté par cette proposition.
