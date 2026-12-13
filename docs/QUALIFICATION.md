## 13 décembre 2026 — installation native en une commande

Installation publique qualifiée sur Hetzner temporaire Ubuntu 24.04.5 x86_64 en 189 secondes, sans domaine. Révision `9952050`. HTTPS, accès privé à usage unique, services, sandbox, relance et redémarrage vérifiés. Les trois MCP locaux sont installés avec liaison au compte principal, testée sur identité synthétique. Maintenance quotidienne active, version déjà à jour. Serveur supprimé et inventaire vérifié. Comptes et modèle réels à connecter par l’opérateur. [Rapport et limites](reviews/INSTALLATION-CLI-2026-12-13.md).

## 13 décembre 2026 — trois MCP locaux d’administration raccordés

Publié local-admin-mcp-r2-20261213 : Caddy/UFW/tâches exposent le même contrat MCP
standard à cinq outils. Le broker du harness et le SDK stdio atteignent les
services réels. Service privilégié optionnel actif et activé au démarrage,
credentials privés hors dépôt, compte opérateur figé, mode lecture seule et
sélection des spécialistes vérifiés de nouveau à l’appel. L’inventaire réel et
la UI présentent quinze outils, neuf en lecture seule, zéro pour un profil étranger.

`check` (856 frontières + workspaces), `format:check`, build (44 routes produit)
et tests passent : 220 tests ordinaires, 219 succès et le SQL opt-in ignoré ;
39 tests PostgreSQL réussis sur conteneur temporaire dédié, ensuite supprimé.
Cas critiques : concurrence/CAS, replay divergent, journal pending après crash,
checksum invalide, transport Unix coupé après effet, erreur de persistance du
reçu final, réconciliation sans deuxième effet, rollback après dérive refusé,
profil étranger, mauvais token, droits readonly, schéma/digest et validation SDK
non représentable en JSON Schema. Aucune génération modèle réelle.

Mutations Caddy et UFW sur conteneur isolé, puis réseau/fichiers UFW isolés dans
une unité systemd avec les protections livrées. Caddy : vrai backend HTTPS interne,
route antérieure conservée, création, replay, persistance après redémarrage,
ETag/If-Match et rollback ; domaine existant et ports admin refusés. UFW : kernel
réel, IPv4/IPv6, CIDR et hôte /32, création, changement d’action en place,
remplacement avant retrait de l’ancienne restriction et rollback ; collisions
avec ports/plages antérieurs et autre UUID refusées. Tâches via HTTP réel sur SQL
temporaire : normalisation UUID/espaces, création, version, rejeu sans doublon,
isolation et archivage au rollback sans occurrence. Conteneur et fixtures retirés.

Live : applications Caddy et règles UFW exactement préservées par empreinte.
Migration ciblée de l’administration Caddy TCP vers socket privé, sans recharger
le Caddyfile ni modifier les routes publiques. Accès direct du compte modèle au
socket Caddy et au credential MCP refusé. API/worker/web/engine/admin et statique
publiés sous portes file/voix ; 3 595 artefacts de serveur/modules identiques au
build final, anciennes releases conservées, aucune migration SQL. Lectures réelles
des trois ressources, plans Caddy/UFW sans effet ; pas de tâche existante à
planifier en live. Refus d’écriture readonly confirmé par le vrai broker HTTP du
harness. Zéro reçu de mutation live.

Navigateur HTTPS : deux inventaires, détails de modification remplis, quatre
largeurs 320/390/768/1440, pas de débordement ni erreur JS ; 14 connexions
existantes préservées, build vérifié, aucune écriture métier, session QA révoquée.
Backups état et SQL chiffrés hors machine avant/après, déchiffrement de contrôle.
Le bootstrap n’a pas été modifié ni requalifié ; aucun modèle public, certificat
public nouveau ou nouvelle installation n’est déclaré qualifié par ce lot.

[Contrat](specs/LOCAL-ADMIN-MCP.md),
[exploitation](architecture/LOCAL-ADMIN-MCP.md),
[auto-revue](reviews/LOCAL-ADMIN-MCP-2026-12-13.md). Preuves sous
`output/qualification/local-admin-mcp-2026-12-13` et `qualification/ui/local-admin`.

## 13 décembre 2026 — inventaire du module Caddy local

Publié local-caddy-inventory-20261213 : catalogue MCP réel généré au build,
proxy_status/proxy_plan visibles dans MCP et Outils, explicitement non exposés au
modèle. Aucun déploiement d’observateur, appel d’outil ou changement Caddy.
211tests unitaires réussis/1SQLopt-inignoré ;39PostgreSQLtemporaires ;types839frontières,
format et build. Trois UI et HTTPSréel deuxvues/quatreformats ;14connexionspréservées,
QA révoquée, zéro génération.93fichiers compte/config/Caddy identiques et PIDCaddy
inchangé. Anciennes releases conservées, aucune migrationSQL. Preuves
`output/qualification/local-caddy-inventory-2026-12-13` et
`qualification/ui/local-caddy`, [auto-revue](reviews/LOCAL-CADDY-INVENTORY-2026-12-13.md).

## 13 décembre 2026 — continuité de contexte portable

Lot : archives de messages et nouvelles sorties d’outils, synthèses CAS avec
citations/revisions, restauration selon budget conservateur et compteur de cache
consultable. Éléments omis signalés au moteur et dans les détails des ressources.
La reprise native et ses protections restent conservées à configuration égale.

Publié portable-context-20261213 : 209 tests unitaires réussis/1 SQL opt-in
ignoré, 39 contrôles PostgreSQL temporaires, types/835 frontières/format/build,
deux suites navigateur et HTTPS réel quatre formats, quatre schémas natifs
acceptés sans génération. Les huit entrées du Snake sont consultables par le
service d’archives en production ; modèle conservé. Migration022 additive,
quatre services actifs, QA révoquée. Backups SQL/état avant/après chiffrés hors
hôte puis déchiffrés, 85 fichiers compte/config comparés identiques.

Contrôles et publication : voir les preuves
`output/qualification/portable-context-2026-12-13` et
`qualification/ui/portable-context`. PostgreSQL dédié jetable, scénarios 151
missions, contexte complet/petit modèle, archives anciennes, Unicode long,
isolation, révisions/rejeu/concurrence et reprise ancienne face à un état ultérieur.
Schémas acceptés par Codex natif sans credentials et sans génération. Pas de
certification de synthèse par modèle réel. [Auto-revue](reviews/PORTABLE-CONTEXT-2026-12-13.md).

## 11 décembre 2026 — fin de la coupure automatique de cinq minutes

Le worker n'impose plus de durée totale par défaut. L'arrêt manuel, les erreurs
de transport, le bail, la concurrence et les limites d'outils restent en place.
Une durée positive explicitement configurée est conservée ; zéro la désactive.
Comportements vérifiés avec une horloge virtuelle, sans appel modèle. Aucune
relance automatique des anciennes missions interrompues.
[Auto-revue](reviews/NO-IMPLICIT-MISSION-DEADLINE-2026-12-11.md).

## 11 décembre 2026 — conversation orientée résultats

Plan des tâches et critères sauvegardé avant délégation, résultats renseignés par
la coordinatrice. Progression et équipe intégrées à la bulle ; une ligne par agent
avec contribution au clic. Réponses orientées usage, détails techniques consultables.
Parcours publié et vérifié sur quatre formats, puis sur le fil OpenRouter gratuit.
Deux tâches terminées ; interruption d'un agent conservée, seconde partie reprise
par Nora après réconciliation opérateur. Les objectifs projet restent distincts.
[Auto-revue et preuves](reviews/CHAT-RESULTS-TEAM-2026-12-11.md).

## Qualification du 11 décembre 2026 — deux petits projets réels

Deux conversations persistantes créées : OpenAI via abonnement ChatGPT/Codex et
OpenRouter. OpenAI : spécialistes Milo/Léa, CLI livrée, huit tests indépendamment
réussis dans le sandbox. OpenRouter : reprise exclusivement gratuite avec Muse
Ember 1.1, Léa/Milo réussis et sept tests indépendamment réussis ; usage facturé
inchangé pendant cette reprise. Essais précédents conservés, aucun crédit ajouté.
Propriété des nouveaux projets du compte historique et passage de relais
corrigés sans élargir le sandbox.
Types/format/build passent ; 174 tests réussis, 1 SQL optionnel ignoré, 35 tests
PostgreSQL dédiés réussis. Qualifications natives avec UID distincts et canari
privé réussies. Ceci ne qualifie pas tous les modèles ni tous les workflows.
[Auto-revue et preuves](reviews/PROVIDER-E2E-2026-12-11.md).

## 11 décembre 2026 — édition des skills

Skills personnels installés et méthodes intégrées éditables depuis un dialog.
Personnalisations par compte, CAS et reçus, fichiers annexes conservés ; exports
et restauration MCP adaptés. Enregistrement explicite puis synchronisation
automatique. Skills système en lecture seule. Contrôles techniques, PostgreSQL
isolé et navigateur qualifiés ; aucun essai LLM réel.
[Auto-revue](../docs/reviews/SKILL-EDITING-2026-12-11.md).

## 11 décembre 2026 — revue globale des skills

36 skills d’équipe et 5 natifs examinés, 22 workflows ajoutés. Types/format/build
et 164 tests réussis (1 SQL optionnel ignoré) ; 5 tests profils/délégation repassés
après vérification finale. Anciens choix, identités et droits préservés. Contrats
MCP frais contrôlés : 50 noms cités disponibles, aucune configuration modifiée.
Contenus/copies et profils vérifiés dans le compte réel aux quatre formats.
Aucun appel LLM ou effet métier pour cette qualification.
[Auto-revue](reviews/SKILLS-REVIEW-ALL-2026-12-11.md).

## 10 décembre 2026 — skills détaillés et catalogue Billing

14 skills valides, générateur cohérent, types/format/build et 164 tests réussis
(1 SQL optionnel ignoré). Anciennes sélections et périmètres préservés. Quatorze
contenus/copies comparés sur le compte réel, profil Alma à cinq skills et formats
320/390/768/1440 px contrôlés. Catalogue Billing actualisé de 52 entrées périmées
vers 49 outils actuels : vingt références des procédures disponibles, credentials
et treize autres connexions inchangés. Aucun appel LLM ni écriture métier.
[Auto-revue](reviews/OPERATIONAL-SKILLS-2026-12-10.md).

## 10 décembre 2026 — lecture des skills et personnalités

Instructions complètes, copie et lecture sans édition publiées dans les fiches
Skills et Agents. Lecture native confinée, erreurs/réessai et réponses tardives
contrôlés. 164 tests réussis, 1 SQL optionnel ignoré ; 35 tests PostgreSQL sur base
temporaire dédiée supprimée. Compte réel vérifié à 320/390/768/1440 px, copies
comparées au texte complet, aucun appel LLM ni écriture métier.
[Auto-revue](reviews/INSTRUCTION-VIEWER-2026-12-10.md).

## 10 décembre 2026 — définitions des agents et skills

Dix profils et dix skills corrigés et publiés sur dev.natio.re. Types, frontières,
formatage, build et tests contrôlés : 163 réussites, 1 SQL optionnel ignoré.
Validation des dix SKILL.md et génération reproductible ; missions et personnalités
distinctes, identifiants/services inchangés. Édition qualifiée sur fixtures à
320/390/768/1440 px ; profils Alma/Jules/Adam vérifiés sur le compte réel aux quatre
largeurs, sans débordement. Aucun appel de modèle ni écriture métier.
[Auto-revue](reviews/AGENT-DEFINITIONS-2026-12-10.md) et
[preuves](qualification/agent-definitions/checks.json).

## Spécialistes et catalogue — 10 décembre 2026

Catalogue commun rechercher/contrat/lire/exécuter, sélection MCP par spécialiste,
snapshots de droits version1 et contrôles de révocation.10 profils/skills portables,
dont Comptabilité, Messagerie et Infrastructure. npm ci/types/789 frontières/format/
build44routes et164 tests (163 succès+1SQL opt-in ignoré) passent ;35 PostgreSQL
isolés et deux suites UI SDK passent aux quatre formats. Publication API/web/worker réversible ;10 profils,8 contrats de pilotage Nora et4
pour le spécialiste. Lecture réelle Facturation via catalogue et enregistrement
Codex natif réussis sans génération. HTTPS quatreformats, credentials/grants/WhatsApp
inchangés, sauvegardes chiffrées relues et session technique révoquée.
Preuves docs/qualification/specialists-catalogue.

## Tous les outils MCP — 10 décembre 2026

Retrait du plafond global32 et sélection jusqu’au catalogue300 par serveur,
validation PATCH/stockage cohérente.155 tests (154pass+1SQL optionnel ignoré),
types/770 frontières/format/build passent.35 PostgreSQL dédiés passent dans un
conteneur isolé supprimé sur nora-tests. Preuves docs/qualification/mcp-all-tools ;
publication web réversible et activation réelle170 outils hors WhatsApp vérifiées.
Broker worker180 outils (10 WhatsApp antérieurs conservés),110 en lecture seule ;
Codex natif accepte le catalogue sans génération. Deux suites UI SDK et HTTPS réel
aux quatre formats passent,52 outils Facturation cochés ; sessions QA révoquées,
sauvegardes avant/après chiffrées relues. Hetzner/OVH restent à saisir au portail.

# Vérification du socle

## Politique active — 8 décembre 2026

Sur instruction de Jérôme, les deux workflows GitHub Actions sont retirés.
GitHub sert à synchroniser le dépôt ; les contrôles ci-dessous restent requis,
exécutés hors Actions. Les mentions de CI dans les entrées datées ci-dessous
sont historiques et ne décrivent plus le dispositif attendu.

Pour les tests réels des installateurs : créer un petit serveur Hetzner temporaire
peu coûteux, exécuter les contrats sur l’hôte vierge, rapatrier les preuves sans
credentials, puis supprimer le serveur et vérifier sa suppression même après
échec. Le serveur permanent nora-tests n’est pas requis pour cette qualification.
Aucun serveur créé ni nouvel essai d’installation réalisé dans ce changement.

L’échec conversation/projet observé pendant l’audit du 8 décembre reste un constat
à reproduire et diagnostiquer hors Actions ; supprimer la CI ne valide pas ce
parcours. Les résultats d’audit antérieurs ne sont pas réécrits.

## Contrôles reproductibles

- `npm run check` : TypeScript strict et frontières de dépendances.
- `npm run format:check` : format commun des sources.
- `npm test` : politiques, workspaces et protocole NDJSON ; suite SQL ignorée
  explicitement si aucune URL de test n'est fournie.
- `npm run test:postgres` : vraie base PostgreSQL temporaire, rôle restreint,
  transactions concurrentes, idempotence, capacité globale, baux, writers périmés,
  reprises, réconciliation, annulation, persistance et HTTP authentifié.
- `docker build -t nora-harness:foundation .` puis
  `sudo apparmor_parser -r deploy/security/nora-harness-worker`, puis
  `node scripts/test-installation.mjs` : stack Compose isolée, migrations et healthchecks.

Les tests SQL utilisent un conteneur propre sous un nom aléatoire, un port
loopback aléatoire et du stockage tmpfs. Ils ne lisent pas de credentials de
production et retirent leur conteneur. nora-tests étant plein lors de ce lot,
les contrôles légers sont réalisés localement avec des ressources bornées ;
pas de test de charge ni de modification d'un service déjà installé.

## Modèle réel, distinct des tests ordinaires

`node scripts/test-postgres.mjs --live` utilise une clé OpenRouter explicitement
fournie par fichier privé via NORA_QUALIFICATION_KEY_FILE, ou en environnement
de processus. Le script refuse le test si le modèle choisi n'affiche pas un tarif
prompt/completion/request nul dans le catalogue du fournisseur au moment de l'essai.
La clé n'est pas écrite dans la configuration native ni dans un rapport.

Il soumet une mission à l'application HTTP, puis fait exécuter le worker et Codex
app-server sur un vrai fichier synthétique. Le code du fichier n'est pas dans le
prompt et une commande de lecture doit être observée. Une seconde instance du
moteur reprend le thread natif et restitue ce code depuis l'historique.

`node scripts/test-installation.mjs --live` vérifie le même type de lecture depuis
la stack Compose avec le moteur sous UID1000, vérifie le refus d’écriture et
d’accès réseau des commandes, la protection de l’environnement du superviseur
et la conservation du résultat après redémarrage API/worker. Sa clé temporaire est montée depuis
la RAM de l'hôte et retirée ensuite. Aucun appel modèle réel n'est lancé en CI.

Les preuves sont dans `qualification/foundation/`. La présence d'un rapport ne
dispense pas de vérifier son état passed, sa date et le résultat de la commande.
Ces scénarios ne qualifient ni micro mobile, ni notifications push, ni un second
harness réel, ni toutes les fonctions de Codex. Les événements/résultats de tests
sont synthétiques et ne représentent pas un travail utilisateur achevé.

## Lot MCP locaux et monorepo — 27 novembre

Les nouveaux tests dans `tests/admin-mcp.test.ts` utilisent de vrais clients SDK
et processus MCP stdio, avec observateurs synthétiques isolés : protocoles
2025 (legacy) et 2026-07-28, isolation des catalogues, validation d’entrées,
aperçus non exécutables, indisponibilité du socket, refus des méthodes HTTP
mutantes et protection des sockets. Sous root, le test vérifie aussi le refus
d’accès à un processus UID65534. Aucun appel LLM ni changement système.

Les dépendances des workspaces sont vérifiées par `npm run check`. Le Dockerfile
historique est adapté au monorepo et sa construction est vérifiée ; cela ne
qualifie pas le futur déploiement natif.

`bash -n deploy/ubuntu/doctor.sh` et `systemd-analyze verify` contrôlent la syntaxe
du diagnostic et des unités d’observation. Ces unités n’ont pas été démarrées sur
l’hôte ; leurs permissions et durcissements doivent être qualifiés à l’exécution
sur Ubuntu isolé avant installation automatique.

Contrôle natif facultatif et strictement en lecture : après construction,
`node scripts/qualify-admin.mjs --read-host-state`. Il lit UFW et adapte le
Caddyfile disque avec les vrais exécutables, sans exposer la configuration dans
le rapport. Il adapte aussi un aperçu synthétique dans un fichier temporaire
ensuite retiré. Il ne recharge pas Caddy, n’active pas UFW et ne certifie pas HTTPS.
Voir `qualification/admin/native-read.json`.

nora-tests a été contrôlé et reste plein. Les contrôles de ce lot sont légers,
locaux et sans modification des services ; la CI utilise son propre runner.
Les tests de mutation pare-feu/proxy et d’installation native restent à faire.

La CI vérifie les modèles d’unités avec `node scripts/check-systemd.mjs`, qui
résout Node sur le runner dans une copie temporaire, sans installation système.
La première exécution CI a détecté l’absence de `/usr/bin/node` sur le runner ;
le contrôle tient maintenant compte du chemin fourni par setup-node.

## Première tranche native et UI

Sur nora-dev :14 tests unitaires/MCP/auth,10 contrôles PostgreSQL isolés sans
skip, mission gratuite avec lecture réelle et reprise de fil, refus natifs
écriture/réseau et lecture de l’environnement du superviseur. API, worker et
passerelle ont été redémarrés ; résultats et session navigateur conservés.
Deux observateurs MCP ont répondu à un vrai client non privilégié sous systemd.
Le verrou temporaire UFW a nécessité une exception d’écriture ciblée, désormais
présente dans le modèle et préparée via tmpfiles. Aucun outil apply exposé.

Playwright/Chromium sur le serveur dédié :390×844,360×780,768×1024,1440×900,
sans débordement horizontal. Mission envoyée depuis le navigateur et réponse
réelle observée, navigation activité, session après reload, accès missions
refusé sans cookie, lien à usage unique et aucune erreur JS capturée.
Une première passe a révélé la navigation vers un fragment sans rechargement ;
le client traite maintenant hashchange et le scénario repasse.

Voir qualification/native et qualification/ui. Les captures mobiles ont des
cadres390×844 réels, sans coque ni faux écran ; les tests n’émulent pas le clavier
matériel d’un téléphone ou toutes ses permissions. Micro, push et SDK Capacitor
restent hors qualification. Les essais modèle sont séparés de la CI.

## Identité Nora et titres — 27 novembre

L’interface utilise le nom Nora seul dans l’en-tête. Les titres Le QG, Conversation,
Projets et Activité sont séparés du nom, sans fil d’Ariane ni préfixe décoratif.
Le titre du navigateur suit la vue courante. Les chemins techniques existants
restent compatibles avec l’installation ; aucune donnée ni session n’est migrée.
La vérification visuelle de cette correction n’appelle aucun modèle.

Contrôles passés : check, format:check, build et 14 tests (suite PostgreSQL
explicitement ignorée, stockage inchangé). Vérification Chromium sur les quatre
vues en 360×780, 390×844, 768×1024 et 1440×900 : aucun débordement horizontal,
aucune erreur JavaScript ; titres de page et titre navigateur contrôlés.
Preuves : `qualification/ui/branding.json` et captures `*-nora.png`.

## Fil d’Ariane compact — ajustement du 27 novembre

La demande suivante conserve le titre dans l’en-tête : Nora est reliée par un
chevron discret à une capsule contenant le titre courant. Une liste ordonnée
nommée Fil d’Ariane et aria-current identifient le contexte ; Nora ramène au QG.
Le contenu ne répète plus les titres. Les vérifications précédentes restent
l’historique de la première correction.

Contrôles passés : check, format:check, build, 14 tests (suite PostgreSQL
ignorée explicitement), puis Chromium sur les quatre vues en 320×740, 360×780,
390×844, 768×1024 et 1440×900. Aucun chevauchement de l’en-tête, débordement
ou erreur JavaScript. Retour au QG par Nora vérifié, aucun appel modèle.
Preuves : `qualification/ui/breadcrumbs.json` et captures `*-breadcrumbs.png`.

## Densité sur petits téléphones — 27 novembre

À partir de la capture utilisateur, le mode téléphone (moins de 760px) réduit
l’en-tête à 64px et la navigation à 60px. Illustration adaptée à la hauteur
disponible, cartes et espacements réduits, bouton principal de 46px minimum.
Les vues projets, activité, conversation et réglages suivent cette densité.
Le texte de contenu conserve sa taille lisible ; les commandes principales
gardent des cibles de 44px minimum. Le clavier logiciel réel reste à qualifier
sur appareil ; le test navigateur contrôle seulement le champ focalisé.

Contrôles passés : check, format:check, build, 14 tests (suite PostgreSQL
explicitement ignorée, stockage inchangé). Après l’ajustement du dernier
espacement sur écran court, reconstruction web et nouvelle vérification Chromium.
Les quatre vues sont vérifiées en 320×568, 360×560, 360×648, 390×664, 390×844,
768×1024 et 1440×900 : aucun débordement horizontal ni erreur JavaScript.
Le raccourci d’accueil tient au-dessus du dock sans défiler sur chaque petit
format testé ; la fin du contenu reste accessible au défilement dans chaque vue.
Menu et fil d’Ariane sans chevauchement ; accès au champ et aux réglages vérifié.
Preuves : `qualification/ui/compact.json` et captures `*-compact.png`.
Aucun appel modèle, aucune modification des données ou sessions.

## Clarté des actions et navigation — 27 novembre

Quatre destinations accessibles directement : QG, Conversation, Projets,
Activité. Le dock est réservé à la saisie dans une conversation connectée.
L’accueil connecté contient une seule action principale Écrire à Nora et un
suivi des missions. L’aperçu public explique la connexion par lien personnel
et ne présente pas d’envoi sans session. L’espace de démonstration est nommé
Espace de test ; les fonctions futures sont indiquées dans le menu.
Le rendu des écrans est isolé dans apps/web/src/screens.ts ; main.ts conserve
la navigation, les appels et les événements. Les styles devenus inutiles
(ancienne bannière et raccourcis) sont retirés.

Contrôles passés : check, format:check, build, 14 tests, PostgreSQL explicitement
ignoré (stockage inchangé). `tests/e2e/navigation.mjs` contrôle sans appel modèle
les parcours publics puis, si un lien QA privé est fourni sur stdin, les parcours
connectés, le brouillon conservé et la déconnexion de cette seule session.
Exécution réelle avec lien QA : rapport passé dans `qualification/ui/navigation.json`,
six formats de 320×568 à 1440×900 sans débordement ni erreur JavaScript.
Captures publiques accueil/projets et conversation connectée vide dans
`qualification/ui/*-clarity.png`. Aucune demande envoyée ni mission modifiée.
Les sessions utilisateur existantes restent préservées.

## Série complète Station claire — 27 novembre

128 écrans statiques rendus (120 mobiles, 4 tablette, 4 ordinateur),
6 planches de composants et 6 parcours. Logo Nora et drone extraits avec
imagegen puis réutilisés ; bulles, composeur et en-têtes communs en HTML/CSS.
Les fichiers sont dans design/station-claire, dans un nouveau dossier conservant
les anciennes séries. Aucune modification du frontend déployé ni des sessions.

Le rendu Chromium vérifie géométrie, images chargées, commandes principales
dans le viewport et absence d’erreur JavaScript sur toute la série.
Les 120 vues mobiles passent en plus en 320×568 et 360×648 : aucun
débordement horizontal, même logo/en-tête, libellé Prompts constant,
date/actions dans les en-têtes des bulles et footer à quatre champs,
Relancer seulement côté utilisateur, composeur avec voix, envoi et Prompts.
Les contenus longs utilisent une région défilable ; des vues suite sont fournies.
Les rapports verification-rendu.json, verification-320x568.json et
verification-360x648.json conservent les mesures.

L’assemblage contrôle les PNG et leurs CRC, crée les PDF avec sommaire
cliquable et signets, vérifie l’archive et les destinations des parcours.
Les données, modèles, quotas et succès montrés sont fictifs. Cette vérification
graphique ne qualifie pas le clavier réel, les interactions ni l’intégration
aux services. Aucun appel LLM métier, migration, modification d’UFW ou de Caddy.

## Frontend Station claire intégré — 27 novembre

128 routes HTML/CSS issues du catalogue approuvé, mêmes ressources, styles et kit SVG.
Deux modes distincts : données/services disponibles et maquettes marquées avec exemples.
Le build externalise les styles inline : CSP conservée sans unsafe-inline.
Le nettoyage de dist retire les anciens modules avant compilation.

Tests : check, format:check, build, 14 tests unitaires/MCP/auth (SQL explicitement
ignoré, backend et stockage inchangés). Le test Chromium `npm run test:ui` vérifie
les 128 routes design en 360×780 et les 128 routes normales en 320×568, la CSP,
les Prompts persistés et insérés sans envoi, l’échappement HTML, Copier,
l’archivage/restauration et la déconnexion. Une réponse réseau perdue est simulée
après soumission : après reload, le même payload et la même clé sont renvoyés ;
une seule mission fixture existe. Aucun modèle réel n’est appelé.

Une qualification HTTPS distincte teste les 128 vues sur dev.natio.re puis
une session QA privée, le composeur aux formats 320×568, 360×648, 390×844,
768×1024 et 1440×900, et la déconnexion de cette seule session. Aucun POST mission.
Rapports : qualification/ui/station/browser.json et live.json ; captures réelles
recopiées dans design/station-claire/web. Aucune session propriétaire révoquée.

Déploiement statique atomique via deploy/ubuntu/deploy-web.py : ancienne release
conservée, API/worker/passerelle non redémarrés, volumes et données inchangés.
Les métriques absentes restent non communiquées et les options de modèle/droits
restent imposées par le serveur. Les données locales sont explicitement locales.

Dernière exécution de la suite UI : les 128 routes normales passent en 320×568 ; les 128 routes design passent en 360×780. Archivage/restauration locaux vérifiés. Les captures déployées incluent la navigation latérale à 1440×900.

La revue visuelle a corrigé une taille native de drone dans l’état conversation vide. Un contrôle de débordement interne des régions de contenu et une borne explicite de l’avatar ont été ajoutés. La qualification HTTPS compare aussi les SHA-256 du JS principal, du CSS et du catalogue servis avec le build vérifié. Les Prompts actifs à portée conversation sont vérifiés dans le payload de la fixture, sans appel modèle.


## Onboarding MCP — 27 novembre

Création/connexion par code, client Nora distinct de Heart, premier rattachement
par lien opérateur, propriétaire unique et session liée à son UUID. 16 tests
backend/auth/MCP passent ; 10 contrôles SQL/HTTP passent séparément sur base
jetable. Le portail passe 121 contrôles HTTP/SQL avec deux comptes synthétiques,
isolation des clients, compatibilité des scopes Heart et non-rotation de ses clés
lors du bootstrap d’une autre installation Nora.

La suite navigateur onboarding couvre création/connexion, code conservé après
reload, refus, expiration, mauvais compte, confirmation et QG, en 320×568 et
360×648. Le catalogue conserve 128 vues design et 128 vues normales testées
avec fixtures. Le test HTTPS vérifie 128 maquettes, tous les modules JS/CSS
servis et cinq viewports : 320×568, 360×648, 390×844, 768×1024, 1440×900.
Une session QA à usage unique ouvre le portail réel, attend un poll réel puis
se déconnecte. Aucun compte ou clé n’est créé par ce test. Le consentement du
propriétaire reste à faire dans son navigateur.

Déploiement : passerelle web et frontend uniquement sur nora-dev ; migration
additive 011 et portail sur nora-mcps après sauvegarde chiffrée copiée hors
machine avec SHA-256 concordant. API, worker et services MCP non redémarrés.
Anciennes releases conservées. État local, sessions et données préservés.

Preuves : qualification/native/onboarding-portal.json,
qualification/ui/onboarding/browser.json, qualification/ui/station/live.json.
[Contrat, sécurité et limites](ONBOARDING.md).


## Compte directement dans Nora — révision du 27 novembre

La demande suivante remplace les allers-retours humains du lot précédent :
formulaires e-mail/mot de passe dans Nora, appel BFF aux routes existantes du
portail, autorisation du client Nora puis bootstrap côté serveur. Aucun changement
du runtime Heart ou des routes du portail. Mot de passe jamais persisté, cookie
du portail transitoire révoqué en finally, sessions et clés hors du navigateur.

18 tests backend/auth/MCP passent. 10 contrôles PostgreSQL/HTTP sur base jetable
passent. Une intégration supplémentaire utilise le vrai serveur du portail et
l’adaptateur Nora sur PostgreSQL isolé : 48 contrôles, création, connexion à un
compte existant, erreurs, isolation A/B, reconnexion sans rotation des clés et
révocation des sessions transitoires. Elle vérifie aussi les URLs réellement
délivrées par le portail (/memory, /projects, /vault).

Chromium vérifie inscription/connexion dans un seul onglet en 320×568 et 360×648 :
Afficher/Masquer, e-mail conservé après erreur, mot de passe vidé, aucune donnée
d’authentification dans localStorage/sessionStorage et aucun accès du navigateur
au domaine MCP. Test HTTPS distinct : un compte .invalid en mode connexion est
refusé par le vrai serveur, puis la session QA est déconnectée. Aucun compte,
clé, mission ou appel LLM n’est créé par cet essai de production.

Preuves : qualification/native/onboarding-direct-portal.json et
qualification/ui/onboarding/browser.json. Sources, parcours et captures actuels :
[docs/ONBOARDING.md](ONBOARDING.md).

## Onboarding du moteur — 27 novembre

Codex 0.167.0 : 21 tests backend/MCP/auth/moteur passent ; le test SQL ordinaire
reste explicitement ignoré sans base. Les 10 contrôles PostgreSQL/HTTP tournent
séparément sur un conteneur jetable. Les tests moteur utilisent un vrai processus
NDJSON synthétique et le transport Unix/HTTP : catalogue, connexion, clés,
persistance privée, réglages relus par le worker, refus de reprise incompatible
et refus de configuration affaiblissant la protection des credentials.

PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node tests/e2e/engine-setup.mjs
vérifie le parcours à 320×568 et 360×648, sans débordement : fournisseur,
autorisation simulée, modèle/effort, préférences, confirmation, réglages, erreur
de clé, absence de secret en stockage navigateur. Le test compte MCP exige
maintenant le passage à la configuration moteur plutôt qu’un QG prématuré.

Sous root, après build, node scripts/qualify-engine-sandbox.mjs utilise le vrai
binaire Codex et uniquement des identifiants synthétiques : lecture du workspace,
refus du cache auth, refus d’écriture/réseau, écriture autorisée dans le workspace,
refus d’écriture dans TMPDIR, configuration d’un fournisseur sur installation vierge, validation de config/read et refus des anciennes
surcharges sandbox. Aucun appel LLM. Preuve : qualification/native/engine-setup-sandbox.json.

La connexion personnelle ChatGPT et une réponse de génération avec le modèle
choisi restent à valider par le propriétaire. L’autorisation ChatGPT ne peut
pas être remplacée par un compte MCP ni par les credentials d’une autre installation.

Le contrôle déployé scripts/qualify-engine-setup.mjs lit le socket réel et le
catalogue OpenRouter sans changer de compte/profil : services actifs, origine
refusée, accès interdit à un autre UID. qualification/native/engine-setup.json.

## Projets MCP, accès Conversations et première discussion — 27 novembre

24 tests backend/MCP/auth/moteur passent ; 10 contrôles PostgreSQL séparés passent.
tests/remote-data.test.ts utilise le vrai SDK client sur HTTP synthétique :
deux comptes, clés révoquées, origine fixe, erreurs filtrées, aucun rejeu
automatique de mutation et refus de proxy arbitraire. La réauthentification
Conversations vérifie le même propriétaire, un accès dédié et les clés existantes
conservées ; pas d’extension de scope du grant Heart.

PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node tests/e2e/remote-data.mjs
vérifie le parcours Projets/Connexions et le premier message à 320×568, avec
projets visibles aussi dans un second navigateur indépendant, en 360×648,
sur tablette et ordinateur. Écriture de création
d’issue inconnue rejouée avec le même reçu après rechargement ; conflit de
version conservant le formulaire ; historique non exécutable ; mot de passe
non stocké ; véritable identifiant de session utilisé après le premier envoi
et portée du Prompt conservée. Captures avec données synthétiques uniquement.

qualification/native/remote-data.json qualifie le vrai service Projets avec le
compte déjà autorisé : recherche, reçu identique, création d’objectif/tâche/blocage,
mise à jour et refus de version périmée. Le projet synthétique est ensuite archivé ;
aucune fiche existante n’est modifiée. Le script s’exécute sous nora-web avec ses
droits normaux et sans sortir de credential dans le rapport.

qualification/native/selected-engine.json atteste une réponse réelle via la
file avec ChatGPT/gpt-6.1-sol/medium et un prompt synthétique sans outil.
Les nouveaux échanges ne sont pas encore synchronisés dans le MCP Conversations.
La preuve actuelle ne qualifie pas un accès Conversations réel : le propriétaire
doit encore l’autoriser. Voir PROJECTS-DATA.md.

## Nettoyage UI spécifié, implémenté et relu — 27 novembre

Cette tranche remplace le critère « 128 routes de maquettes visibles » par un
manifeste de 33 routes produit, sans fallback ni mode design public.
Specs : specs/UI-OPERATIONNELLE.md. Plan : plans/NETTOYAGE-UI.md.
Revue : reviews/REVUE-NETTOYAGE-UI.md.

npm run test:ui contrôle tous les liens visibles à 320×568, les anciennes routes
retirées, les images chargées, les headers/footer avec réponse et long auteur,
le fuseau, le titre, les pièces jointes texte, la copie et le reçu après coupure.
Les scénarios compte, fournisseur et données restent qualifiés séparément.
Aucun nouvel appel LLM ni mutation métier réelle pendant ce lot.
La CI installe le navigateur headless et exécute ces quatre tests.

Les anciens rapports/captures documentant 128 maquettes sont historiques.
Les preuves courantes sont qualification/ui/station/browser.json, les captures
operational dans design/station-claire et le contrôle HTTPS live.json.

## Réparation conversations, catalogue et voix — 27 novembre 2026

Spécification `docs/specs/CONVERSATIONS-MODELES-REACTIVITE.md`, auto-revue `docs/reviews/2026-11-27-conversations-modeles.md`. Sélection par demande/conversation, historique filtré et index distinct, journal corrigé, mises à jour DOM, catalogue réel filtrable, menu compact, dictée avec service local séparé et lecture vocale navigateur. Pont MCP Projets en lecture activable. Les suites automatiques utilisent des données synthétiques ; elles ne prouvent pas le micro réel du téléphone ni tous les modèles fournisseurs. Les résultats natifs seront ajoutés après l’essai sur nora-dev.

### Résultats natifs et site déployé
- `qualification/native/conversation-engine.json` : 4 tours bornés, gpt-6.1-sol → gpt-6.2-sol dans le même fil, bifurcation vers nvidia/nemotron-3-ultra-550b-a55b:free après vérification du tarif nul, code synthétique conservé ; vrai appel de recherche Projets MCP par Codex. Aucun appel API payant. Profils de permissions conservés.
- `qualification/native/selected-engine.json` : mission envoyée dans la file avec gpt-6.2-sol/low, exécutée avec ce snapshot alors que le défaut reste gpt-6.1-sol/medium ; réponse exacte en environ 4,1 s.
- `qualification/native/voice-gateway.json` : WAV français synthétique transcrit, WebM/Opus de 15 682 octets transcrit réellement en 4,148 s ; pic mémoire du service environ 435 Mio, plafond 512 Mio. La première durée WAV inclut les contrôles MCP suivants et n’est pas une latence ASR pure.
- `qualification/ui/conversations/live.json` : Playwright sur https://dev.natio.re avec session temporaire du propriétaire, catalogue réel, capture d’un microphone synthétique → MediaRecorder → vraie passerelle → vrai Whisper → brouillon, Connexions et menu sur petits écrans. Zéro mission et zéro modification de défaut. La session de test est révoquée après l’essai.
- Contrôles automatiques : types/frontières, formatage, construction, 25 tests backend, 11 PostgreSQL isolés, 3 gardes de déploiement, cinq suites navigateur sur fixtures. Auto-revue documentée ; aucune revue indépendante revendiquée.

Publication native via migration additive avec sauvegarde privée avant déploiement, puis moteur, passerelle, service vocal isolé et fichiers web. Les données de compte et connexions existantes sont conservées. Le microphone physique et la perception de la voix sur le téléphone restent à valider par l’utilisateur ; les tests n’utilisent que de l’audio synthétique.

## Continuité réelle et overlays — 27 novembre 2026, 20:36 UTC

Les anciens tests ne couvraient pas la reprise complète depuis le QG ni le rechargement d’une conversation sans message. La migration 003 crée une véritable ressource Session avec titre et modèle durables ; les anciens fils sont conservés. Les retours des Prompts/réglages portent l’identifiant et le CTA QG reprend le fil. Les éditions et connexions s’effectuent dans un dialog avec actions visibles et erreurs locales.

- `qualification/ui/continuity/browser.json` : création/rechargement, Prompts/retour et brouillon, deux messages dans le même fil depuis un second navigateur, choix propre au fil indépendant du défaut, fil vide dans l’index, erreur de clé visible et champ vidé en overlay sur 320×568.
- `qualification/ui/continuity/live.json` : sur dev.natio.re, création durable du fil vide, deux vraies demandes synthétiques via le navigateur → API → file → Codex gpt-6.2-sol/low. Un code reçu au premier message est restitué au second après rechargement, ouverture/fermeture des réglages et reprise depuis le QG. Le second navigateur retrouve les deux échanges et le modèle. Deux POST missions, zéro changement du défaut, zéro appel API payant, aucune erreur navigateur.
- Backend : 25 tests réussis hors PostgreSQL ; 12 tests PostgreSQL isolés dont reprise du titre/modèle après reconstruction du service et création idempotente. Six suites navigateur sur fixtures, plus garde de build et qualification native.
- Déploiement : sauvegarde privée de la base avant migration additive, services API/worker/passerelle et statique mis à jour sans remplacer comptes ou identifiants existants.

Auto-revue : reviews/2026-11-27-continuite-overlays.md. Les titres et modèles ne dépendent plus du stockage du navigateur. Les Prompts et archives restent propres à l’appareil.

### Compatibilité historique supplémentaire
Le diagnostic a trouvé trois anciens checkpoints sans profil enregistré. `qualification/native/legacy-continuity.json` prouve la reprise sûre : un vrai tour ChatGPT supplémentaire dans le même fil synthétique, nouveau thread natif protégé, deux échanges restaurés sans troncature et code conservé. Le test modifie uniquement la métadonnée du fil de qualification et ne désactive jamais les protections. Les tests couvrent aussi une interruption avant l’accusé de réception de `turn/start`, puis la reprise du marqueur de restauration depuis PostgreSQL. Aucun ancien profil nommé divergent n’est accepté.


## Menu overlay et rythme visuel — 27 novembre

Bandeau commun et menu dédié à deux colonnes, sans changement d’URL du fil.
Les six suites navigateur restent la base de non-régression ; Station vérifie
également les cibles de 44 px, absence de scroll du menu à 320×568, 360×648,
390×844, 768×1024 et 1440×900, focus, fermeture et conservation du brouillon.
Vue courte 568×320 : centre défilable, entrées toujours accessibles.
Recherche Projets compacte et suppression des doubles marges dans les formulaires.
Qualification sur dev en lecture seule avec cookie opérateur éphémère :
`tests/e2e/menu-live.mjs --live-read-only`, zéro mutation et zéro appel modèle ;
preuves dans `qualification/ui/menu-layout/live.json` et captures associées.
Spécification et auto-revue : MENU-ET-RYTHME-VISUEL.md et
2026-11-27-menu-espacements.md.

Résultat du lot : contrôles TypeScript/frontières, formatage, build, 25 tests
unitaires (wrapper PostgreSQL optionnel ignoré ici), trois gardes de build et
six suites UI réussis. Après la dernière réduction des filtres, les contrôles,
les tests unitaires, Station et Données MCP ont été rejoués avec succès.
Qualification déployée du 27 novembre à 21:27 UTC : hashes de tous les assets
JS/CSS identiques au build, menu sans scroll sur quatre formats, fil/brouillon/
scroll préservés, navigation vers les fournisseurs réussie ; aucune écriture
ni erreur navigateur, aucun appel modèle. Rapport :
`qualification/ui/menu-layout/live.json`.


## Formes, FAB et titre de conversation — 27 novembre

Lot spécifié dans NAVIGATION-FAB-ET-TITRES.md. Trois rayons produit (4/8/10),
menu sans tuiles ni gros CTA, barre basse QG/Conversations/Projets. Créations
via FAB contextuels pour projet/conversation/prompt. Les listes réservent leur
bas pour que le FAB ne cache pas la dernière entrée. Stylo visible pour renommer
un fil, overlay dédié conservant la saisie et l’identifiant du fil cible.

Contrôles du dépôt, formatage, build, 25 tests unitaires réussis (wrapper PG
optionnel ignoré, aucune modification du stockage). Six suites UI réussies.
Station vérifie le menu, les cibles, le focus, les hauteurs de lignes communes
et la nouvelle barre ; Données vérifie la création de projet via FAB ;
Continuité vérifie renommage, échec réseau/reprise, sauvegarde après reload et
second navigateur, retour depuis les réglages et brouillon conservé.
Après le dernier ajustement des surfaces d’onboarding, les suites Compte et
Configuration moteur ont été rejouées avec succès.

Qualification déployée réussie par `tests/e2e/menu-live.mjs
--live-synthetic-rename` : seul le fil synthétique de continuity-live peut être
renommé, son titre initial est restauré dans finally. Aucun appel modèle.
Preuves : `qualification/ui/fab-navigation`.

Résultat du 27 novembre à 21:43 UTC : titre modifié sur le fil synthétique,
retrouvé après reload et depuis un second navigateur ; titre initial restauré.
Un PATCH de test et un PATCH de restauration, zéro appel modèle. Tous les assets
JS/CSS servis correspondent au build. Menu sans scroll, fil/brouillon/position
préservés et navigation vers les fournisseurs vérifiés ; aucune erreur navigateur.
Rapport : `qualification/ui/fab-navigation/live.json` ; captures relues.


## Exploration Orbite — 27 novembre, 22:25 UTC

Prototype séparé publié sur https://dev.natio.re/lab/orbite/ à la suite du rejet
de la direction précédente. Guide frontend-design trouvé, installé et lu ;
contrôles custom, menu à une colonne, typographie Space Grotesk, textes réduits
et aides à la demande. Aucun nouveau style ajouté au produit raccordé.

Qualification dédiée : sept vues, menu/modèle/formulaires et huit parcours
d’interaction sur 320×568, 360×780, tablette et desktop ; zéro appel /ui ou LLM.
Titre et projets persistés localement, conversations distinctes, choix du fil
séparé du défaut, filtres, switches et clavier. Captures du vrai prototype dans
qualification/ui/orbite et ensemble.png. Contrôles du dépôt et unitaires réussis.

Qualification HTTPS réussie : tous les assets publiés vérifiés, menu et modèle
utilisables à 320 px, renommage local retrouvé après reload ; aucun appel API
ni erreur navigateur. Publication atomique vérifiant les fichiers du produit
byte pour byte et conservant la release précédente ; Caddy/services/données
non modifiés. La voix et les connexions de cette exploration sont simulées.
Preuves : browser.json, live.json et deployment.json dans qualification/ui/orbite.
La validation esthétique de Jérôme reste à recueillir.


## Signal — alternative élargie, 27 novembre à 22:52 UTC

Orbite est appréciée par Jérôme, qui demande une autre direction comprenant aussi
agents, skills, personnalités et fonctions du harness. Signal est publié séparément
sur https://dev.natio.re/lab/signal/. Police Outfit, palette claire verte/cobalt,
menu Espace/Nora/Système, conversation contextualisée et équipe identifiable.

17 vues principales qualifiées sur 320×568, 360×780, tablette et desktop ; titres
vérifiés pour détecter les mauvais fallbacks. Création et configuration d’agents,
modèles/skills associés, source SKILL.md, personnalités/sliders/prompt avec portée
par conversation, équipe du projet, routine sans LLM, événements, file/capacité,
workspace et réglages distincts vérifiés. États persistés localement, textes
échappés, action principale de profil dans un footer visible sur petit écran.
Contrôles du dépôt, formatage, build et 25 tests unitaires réussis.

Qualification HTTPS réussie : tous les assets publiés vérifiés ; parcours menu,
renommage, agents, source skill et personnalité fonctionnels en local, aucun
appel API/LLM ni erreur navigateur. Produit raccordé ET Orbite conservés byte
pour byte, Caddy et services inchangés. Voix, connexions et exécutions restent
simulées. Aucune activation ou création réelle d’agent, skill ou tâche annoncée.

Preuves : qualification/ui/signal/browser.json, live.json et deployment.json.
Planches : ensemble.png (conversation/agents/skills/personnalités), pilotage.png
(projet/routines/événements/file), details.png (profil/source/personnalité/menu).


## Prisme — troisième piste avec connexions, 27 novembre

Signal est très apprécié et conservé. Prisme reste isolé sous /lab/prisme/ ;
aucune migration du produit ni de ses comptes. DM Sans, papier clair, prune,
framboise, agents en rangées, skills en fiches et personnalités empilées.

28 vues principales à 320×568, 360×780, tablette et desktop. Parcours métier de
Signal conservés ; compte, inscription, fournisseur, autorisation ChatGPT simulée,
expiration/reprise, clé fictive, modèle, personnalité et centre MCP testés.
Consentement OAuth et ajout par nom de variable d’environnement simulés ;
validation HTTPS et erreur accessible dans le dialog. Les marqueurs de mots de
passe, clés et adresse saisie sont absents du stockage local. Zéro requête /ui.

Check, format:check, build et 25 tests unitaires réussis (wrapper PG facultatif
ignoré ; backend inchangé). Planches et rapport : qualification/ui/prisme.
Auto-revue : docs/reviews/2026-11-27-prisme-exploration.md.

Vérification HTTPS réussie : assets publiés conformes, parcours compte/fournisseur
et reprise fonctionnels en simulation ; zéro API, aucune erreur navigateur.
Produit, Orbite et Signal préservés byte pour byte. Preuves :
qualification/ui/prisme/live.json et deployment.json. Aucun service modifié.


## Traverse — démo navigable après les images

Spécification préalable : docs/specs/TRAVERSE-NAVIGABLE.md. Nouveau prototype
isolé, aucune intégration produit modifiée. Journal priorisé, navigation haute,
transcript ouvert, dossiers à onglets, roster/fiche contextuels, étapes verticales.
Composeur commun avec fil destinataire explicite ; délégation dans footer fixe.

Les contrôles du dépôt check, format:check, build et 25 tests unitaires réussissent
(un wrapper PG facultatif ignoré ; backend inchangé). Les preuves du prototype
sont dans qualification/ui/traverse, distinctes des images conceptuelles.
Voix, connexions, validation de décision et exécutions restent simulées.
Revue : docs/reviews/2026-11-27-traverse-navigable.md.

Qualification navigateur dédiée réussie : 28 vues sur quatre formats, parcours
conservés et nouveaux tests Journal/roster/composeur, zéro API et aucune erreur
navigateur. Cartouche Prototype, erreurs/reprises et absence de secrets saisis
dans localStorage vérifiées. Revue des planches de l’implémentation, avec correction
de l’onglet actif pour Dossiers et Équipe.

Publication et contrôle HTTPS réussis : assets conformes, navigation et Journal
locaux, sélection agent/skills/personnalité et connexion/reprise vérifiés à 320 px.
Zéro API, aucune erreur navigateur. Produit et trois autres pistes préservés byte
pour byte ; aucun service modifié. Preuves : live.json et deployment.json dans
qualification/ui/traverse. Démo : https://dev.natio.re/lab/traverse/.


## Relais — fil comme accueil et panneaux de travail

Traverse est jugé moyen ; Signal reste conservé. Nouvelle piste isolée /lab/relais/.
Spécification avant code : docs/specs/RELAIS-EXPLORATION.md. Conversation comme
accueil, retour nommé au même fil, panneaux, menu complet de douze entrées sans
onglets, équipe/style dans le composeur, dossiers en index, agents en fiches.

Qualification dédiée réussie : 28 vues sur 320×568, 360×780, tablette et desktop,
parcours hérités conservés, nouveaux panneaux/retour/Échap et alignement des agents
vérifiés. Zéro /ui, aucune erreur navigateur et aucun secret saisi persisté.
Check, format:check, build et 25 tests unitaires réussis (un wrapper PG facultatif
ignoré ; pas de changement backend). Sources : design/explorations/relais ; preuves :
qualification/ui/relais ; auto-revue : docs/reviews/2026-11-27-relais-exploration.md.
Données, voix, OAuth, MCP et exécutions restent simulés. Pas de validation finale.

Publication et qualification HTTPS réussies : assets conformes, menu complet,
renommage, agents/skills/personnalités, connexion/reprise, panneau et retour au fil
vérifiés, zéro API et aucune erreur navigateur. Produit et quatre autres pistes
préservés byte pour byte. Preuves : qualification/ui/relais/live.json et
deployment.json. Aucun service ni donnée de production modifié.

## Aurore et avatars — 28 novembre 2026
check/format/build réussis ; 25 tests unitaires passent, 1 opt-in ignoré.
Scénarios navigateur conversations, station (34 routes), MCP projets et onboarding
passent. Aurore en production dev.natio.re : vérification read-only sur cinq tailles
avec empreintes JS/CSS/PNG identiques au build, zéro appel LLM, aucune écriture
métier, session QA révoquée. Auto-revue et limites : docs/reviews/REVUE-AURORE.md.

## Portraits transparents et exploration Onde
check/build/format réussis ; 25 tests unitaires passent, 1 opt-in ignoré.
PNG RGBA v3 contrôlé : 24 points de bord alpha 0 et 12 centres alpha 255.
12 icônes SVG sans fond qualifiées. Onde : six formats/hauteurs, axes communs,
champ/micro 48 px, onglets fil/plan, overlays/focus et brouillon.
Contrôle HTTPS : empreintes locales/servies identiques, atlas produit égal au
PNG canonique transparent, zéro API et aucune erreur détectée.
Auto-revue des captures ; pas de validation sur le téléphone physique.
Rapports : qualification/ui/onde/browser.json et live.json.


## Onde — vues et composeur (28 novembre 2026)

Prototype isolé /lab/onde : entête unifié, saisie pleine largeur avec autogrow
48–160 px, outils séparés, prompts rapides, et catalogue des autres vues.
Contrat docs/specs/ONDE-VUES-COMPOSEUR.md ; auto-revue
 docs/reviews/2026-11-28-onde-vues-composeur.md. Tests dédiés et preuves dans
qualification/ui/onde. Galerie issue de captures HTML/CSS réelles.
Aucun backend ni microphone raccordé dans ce prototype ; produit connecté préservé.


## Onde produit — premier lot validé visuellement

Référence approuvée par Jérôme le 28 novembre. Le produit utilise onde.css et les
avatars transparents, avec textarea plein format 48–160 px et prompts rapides en overlay.
Suites dédiées : tests/e2e/onde.mjs et onde-live.mjs (--read-only), plus régressions
continuity/conversations/onboarding/engine-setup/remote-data. Les nouvelles preuves sont
isolées dans qualification/ui/onde-product et son dossier regression.
Aucune génération LLM requise pour ces contrôles ; le test déployé ne modifie pas les données.
Voir docs/specs/IMPLEMENTATION-ONDE.md et docs/reviews/2026-11-28-onde-produit.md.


## URLs lisibles et desktop Onde

Suite tests/e2e/desktop-routing.mjs : 34 routes, compatibilité des anciens liens,
rechargement profond et historique natif, identité et brouillons préservés, quatre formats
desktop et contrôle mobile. Routage History API et fallback Caddy sélectif, sans migration
ni changement des contrats backend. Captures et auto-revue dans qualification/ui/desktop-routing
et docs/reviews/2026-11-28-urls-desktop.md. Régressions fonctionnelles et HTTPS contrôlés.

## Lot Skills natifs — 28 novembre 2026

Référence active : [plan d’intégration](PLAN-INTEGRATION.md),
[spécification](specs/SKILLS-NATIFS.md), [auto-revue](reviews/2026-11-28-skills-natifs.md).

- `npm test` : 29 tests, dont 28 réussis et le groupe SQL ignoré sans base dédiée.
- PostgreSQL isolé : 12 tests réussis via `node scripts/test-postgres.mjs --no-build`,
  exécuté par l’opérateur Docker sur nora-dev. Aucun droit Docker ajouté à Nora.
- `node scripts/qualify-native-skills.mjs` : vrai Codex, HOME temporaire, désactivation
  puis réactivation relues par deux processus ; fichiers et réglages sans rapport préservés.
  Preuve : `qualification/native/skills.json`. Aucun appel de génération.
- `npm run test:ui` : huit suites maintenues, dont Skills. Les fixtures ne prouvent
  pas une exécution LLM. Le catalogue natif déployé est vérifié séparément en lecture seule.
- `PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node tests/e2e/skills.mjs` :
  catalogue, filtres, échappement, activation, conflit, issue inconnue sans rejeu, overlay,
  mobile/desktop et conservation du contexte de conversation après rechargement.

L’activation ne vaut ni installation des dépendances ni permission supplémentaire.
Création/import et déclenchement d’un skill dans un tour LLM : non qualifiés dans ce lot.

## Lot 2 — projets, workspaces et conversations

Contrat : [PROJETS-WORKSPACES-CONVERSATIONS](specs/PROJETS-WORKSPACES-CONVERSATIONS.md).
Auto-revue : [2026-11-28-projets-workspaces](reviews/2026-11-28-projets-workspaces.md).

- Types/frontières (196), format et builds réussis. `npm test` : 30 tests réussis,
  un groupe SQL séparé. PostgreSQL temporaire : 13 tests réussis dont le lien projet,
  les curseurs inter-projets, le refus de modifier le lien et le cwd du worker.
- Neuf suites Playwright réussies. Nouvelle suite `tests/e2e/project-workspaces.mjs` :
  création et envoi d’issue inconnue sans doublon, fil lié au projet, modèle/brouillon,
  rechargement, navigateur vierge, séparation projet/personnel et 320/390/1440 px.
- `node scripts/qualify-project-workspaces.mjs` : vrai Codex en HOME temporaire, thread
  éphémère dans le cwd lié et découverte d’un skill du projet, absent de l’autre projet.
  Aucun turn/start, appel de génération ou credential réel.
- Opérateur : `python3 scripts/qualify-project-broker.py` contrôle le broker déployé,
  préparation/réutilisation, identité, lecture par API/moteur et absence de droit
  d’écriture de dossier ; workspace synthétique supprimé. Preuve native/project-broker-live.json.
  Les tests filesystem passent aussi sous umask 0077.
- Migration additive 004 après pg_dump privé ; API, broker/worker au repos, passerelle et
  statiques déployés. Qualification HTTPS en lecture seule réussie, données MCP réelles,
  section conversations d’un projet et filtre de fils, régressions UI et Skills.
  Session QA révoquée ; aucune conversation utilisateur ni projet MCP créé pour cette preuve.

Les captures de conversation `qualification/ui/project-workspaces/conversation-*.png`
sont des fixtures. Les captures `live-project-*.png` et le rapport
`qualification/ui/onde-product/live.json` proviennent du site déployé.
La création complète avec MCP/SQL est couverte par les intégrations ; la qualification
déployée ne soumet pas de mission LLM et ne prouve pas l’obéissance aux instructions.

## Lot 3 — création/import de skills

Spécification : [CREATION-IMPORT-SKILLS](specs/CREATION-IMPORT-SKILLS.md).
Auto-revue : [2026-11-28-creation-import-skills](reviews/2026-11-28-creation-import-skills.md).

- check/frontières (213), Prettier, builds, contrôle produit et modèles systemd réussis.
- `npm test` : 34 tests réussis, groupe SQL séparé ; PostgreSQL temporaire : 13 réussis.
- Dix suites navigateur réussies ; nouvelle suite skill-packages : création, aperçu avant
  installation, import de fichiers et d’un dossier avec ressources relatives, portée
  projet, erreurs, échappement HTML, reprise après reload avec le même operationId,
  doublon refusé, overlay et boutons visibles à 320/390/1440 px.
- `node scripts/qualify-skill-packages.mjs` : vrai Codex, HOME et projets temporaires,
  création/import réellement découverts, portée projet isolée et portée globale visible
  dans le projet, bytes conservés et répétition idempotente. Zéro génération.
- `python3 scripts/qualify-skill-package-broker.py` (opérateur) : broker déployé,
  installation dans un projet temporaire, relecture native, permissions et même reçu
  d’installation. Workspace synthétique et reçu retirés après contrôle.
- Dépendances production installées depuis le lockfile dans un cache versionné avant
  redémarrage. Anciennes dépendances conservées pour retour arrière ; API/DB inchangées.
- Contrôle HTTPS : catalogue et preview réellement raccordés ; seul le POST de preview
  sans écriture est autorisé par la QA navigateur. Aucun clic Installer, aucune mutation
  de l’espace utilisateur et aucun appel modèle. Session QA révoquée.

Preuves : qualification/native/skill-packages*.json, qualification/ui/skill-packages,
qualification/ui/onde-product/live.json. Captures live-* : site déployé ; autres : fixtures.
Ni cette découverte ni la validation YAML ne certifient l’exécution d’un skill par un LLM,
les dépendances ou les instructions importées. Pas d’import ZIP/URL/Git dans ce lot.

## Personnalités et préférences — 28 novembre 2026

Références : [spec](specs/PERSONNALITES-PREFERENCES.md) et
[auto-revue](reviews/2026-11-28-personnalites-preferences.md).

- Check/frontières (236), format, build, 39 tests backend réussis ; groupe SQL séparé.
- PostgreSQL temporaire : 14 tests réussis, dont snapshot après idempotence, seconde
  tentative conservant sa version, préférences modifiées entre deux messages et refus
  d’un snapshot fourni par le client. Texte des instructions absent des réponses de missions.
- Onze suites navigateur réussies ; Personas rejouée après compaction de l’éditeur.
  Héritage, base/custom, scopes, conflit conservant le brouillon, comparaison avant
  remplacement, résultat incertain confirmé sans rejeu, export et navigateur vierge.
- RPC fixture : instructions exactes, nouveau thread après changement, historique restauré,
  reprise recoveryPending et sandbox lecture seule inchangé.
- `node scripts/qualify-personas.mjs` : schéma de Codex installé déclarant developerInstructions
  pour start/resume/fork, thread natif acceptant le snapshot et préférences incluses,
  HOME temporaire sans identifiants ni génération. Ne prouve pas l’obéissance d’un LLM.
- `python3 scripts/qualify-persona-api.py` : API déployée écrit/relit un profil de conversation
  temporaire ; fichiers privés inaccessibles au moteur ; profil et conversation synthétiques
  retirés. Aucun fichier installation/projet utilisateur modifié, aucun appel de génération.
- Migration additive 005 après sauvegarde privée ; API/worker/passerelle et statiques mis
  à jour, route Caddy validée. QA HTTPS lecture seule de l’éditeur sans sauvegarde et
  régressions des conversations/skills ; session QA révoquée.

Preuves : qualification/native/personas*.json, qualification/ui/personas et
qualification/ui/onde-product/live.json. Captures live-* : site réel, sans modification
des réglages utilisateur ; autres captures : fixtures. Les anciens runs sans snapshot
ne sont pas rétroactivement réécrits et les fichiers AGENTS.md/skills ne sont pas gelés
par ce snapshot de personnalité.

## Mémoire MCP — 28 novembre 2026

Spec MEMOIRE-MCP, auto-revue 2026-11-28-memoire-mcp. Contrôles TypeScript et
245 frontières, format, builds backend/web, 44 tests backend réussis (groupe SQL
ignoré hors URL dédiée), 14 tests PostgreSQL jetables réussis. Douze suites UI,
dont mémoire à 320/390/768/1440px avec données longues, HTML hostile échappé,
pagination, provenance/révisions, coupure/rejeu sans doublon, CAS/relecture,
confirmation d'oubli, fermeture pendant écriture et marqueur UUID au rechargement.
Le parcours mémoire a été retesté après les dernières corrections visuelles.
Trois tests du garde de build produit et contrôle des unités systemd réussis.

Acceptation des outils de lecture par Codex installé sans génération ; tests RPC
prouvent le nouveau thread/restauration quand leur catalogue change. Qualification
réelle via l'adaptateur MCP déployé : lecture, création synthétique, rejeu même UUID,
correction/version périmée, provenance, révisions paginées, oubli/nettoyage et GONE.
Aucun souvenir préexistant modifié. L'outil Projets traduit désormais projectId
(public modèle) vers id (MCP) ; fiche réelle relue par ce même chemin.

Moteur et passerelle déployés, API/SQL inchangés ; static 37 routes, Caddy validé et
rechargé avec rollback prévu. Contrôle HTTPS des empreintes et parcours réels en
lecture seule réussi ; nouvelle vue mémoire et dialog vierge sans sauvegarde,
refus 401 sans cookie, session temporaire révoquée. Captures mémoire réelles
limitées au dialog vierge ; aucun contenu utilisateur publié.
Preuves : qualification/memory/{summary,mcp,deployment}.json,
qualification/native/memory.json, qualification/ui/onde-product/live.json et
qualification/ui/onde-product/regression/memory. Aucun test de génération LLM,
de second harness réel ou de synchronisation des messages revendiqué. Lecture
mémoire modèle désactivée par défaut, activable dans Connexions ; mutations UI
uniquement. Conversations reste sans clé sur cette installation, aucun échange
local poussé implicitement au MCP.

## Publication des conversations — 29 novembre 2026

Spec PUBLICATION-CONVERSATIONS-MCP, auto-revue 2026-11-29-publication-conversations.
49 tests backend réussis, un groupe SQL ignoré hors URL dédiée ; 15 tests PostgreSQL
jetables et treize suites navigateur réussis. TypeScript/265 frontières, format,
builds, trois tests du garde de publication et unités systemd vérifiés. Publication
par étapes avec identifiants/requêtes figés, pertes de réponse, refus de bail expiré,
fencing d’un ancien worker, concurrence globale, pause pendant envoi, compte lié,
consentement et séquence distante étrangère couverts. SDK et HTTP testés avec des
réponses synthétiques ; aucun appel LLM.

Migration additive 006 appliquée après sauvegarde SQL privée. API, moteur,
passerelle et interface déployés, 37 routes. Contrôle HTTPS réel : empreintes des
assets, affichage/lecture de l’overlay sans activer une copie, refus 401 pour invité,
session QA temporaire révoquée. Les captures de cet overlay ne contiennent aucun
message utilisateur. Le compte installé n’autorise pas encore Conversations :
zéro publication activée, zéro job, aucune donnée existante envoyée. **Une publication
distante réelle n’est donc pas qualifiée** ; autorisation requise dans Connexions,
puis essai explicitement choisi. Aucune création de clé par un accès administrateur
ni utilisation d’un credential Mémoire/Projets à sa place.

Preuves : qualification/shared-publication/{summary,connection,deployment}.json,
qualification/ui/shared-publication et qualification/ui/onde-product/live.json.
Cette tranche copie les échanges réussis et terminés ; les dates distantes sont
celles de la publication et le titre/projet est figé à l’activation. Reprise depuis
un autre harness, import/merge, streaming des réponses et exécution sous bail
distant restent à développer ; le jalon de continuité reste ouvert.

## Campagne après autorisation Conversations — 29 novembre, soirée UTC

L’accès est désormais autorisé. Les quatre MCP sont authentifiés : Projets (13
outils découverts), Conversations (14), Mémoire (8), Coffre (9), sans lire de
valeurs du Coffre. **La publication Conversations est maintenant qualifiée en
écriture réelle**, avec un fil QA créé par le worker déployé et le vrai parcours
HTTPS. Le protocole complet utilise ensuite les classes déployées et une base
locale jetable pour simuler des réponses HTTP perdues après commit, rouvrir le
pool, provoquer une vraie expiration de bail à 1s et vérifier les reçus/compteurs.
Pagination figée, ajout concurrent QA et arrêt sans fusion confirmés ; les messages
sont relus dans Nora. Les baux du produit et les autres conversations sont intacts.

Défaut corrigé : POST de publication omettait le champ authorized, qui pouvait
disparaître de l’overlay après pause. GET/POST partagent maintenant leur présentation.
Le runner attend également la fin du POST avant d’en lire l’état. Auto-revues :
2026-11-29-autorisation-publication et 2026-11-29-qualification-reelle.

49 tests backend, 15 PostgreSQL isolés, 13 suites navigateur réussis ; cinq sondes
natives Codex sans génération. Mémoire MCP : cycle synthétique corrigé/rejoué/oublié
sans résurrection ; Projets : fiche réelle ; personnalités : API/fichier privé et
contrôle d’accès moteur. Voix : transcription réelle Whisper, via HTTPS, du WAV
synthétique tests/fixtures/voice/nora-fr.wav (empreinte contrôlée) et de sa
conversion WebM/Opus. Aucun appel LLM.
Contrôle HTTPS général réussi, session QA révoquée, empreintes identiques.

Nettoyage : base/conteneur jetables retirés, fils QA locaux et profil temporaire
retirés, souvenirs QA oubliés, cookies QA révoqués. Deux fils Conversations QA
restent archivés sur le service, qui ne fournit pas d’effacement physique ; aucun
fil existant de l’utilisateur modifié. Le micro/haut-parleur du téléphone et une
nouvelle génération LLM ne sont pas qualifiés par ces essais. La reprise de copie
MCP dans le moteur local reste un chantier distinct.

Preuves : qualification/shared-publication/{summary,live,protocol-live,
connections-live,voice-live}.json ; qualification/ui/shared-publication/live-*.json ;
qualification/memory/mcp.json ; qualification/native et rapport HTTPS général.

## Dictée microphone — 30 novembre 2026

Signalement utilisateur de texte déformé : spec `docs/specs/DICTEE-MICROPHONE.md`,
auto-revue `docs/reviews/2026-11-30-dictee-microphone.md`. Capture isolée par
stream/génération, erreur partielle invalidée, lecture Nora interrompue avant
capture, demande mono/AGC/64 kbit/s. Small Q5_1 remplace base, révision et SHA
épinglés ; plafond vocal 640 Mo. Le silence numérique produisait une fausse phrase
de sous-titres : contrôle PCM conservateur avant inférence, désormais rejeté.
Ce filtre n’est pas un VAD général et ne distingue pas tous les bruits de la parole.

50 tests backend réussis, un groupe PostgreSQL ignoré (pas de changement de
stockage/API). Quatorze suites UI réussies, puis reprise ciblée permission tardive,
changement de fil et capture après auto-revue. Contrôles check/format/build/test
réussis. Publication passerelle, service vocal et web ; API/moteur inchangés.
Essai public MINDS-14 (CC BY 4.0) via véritable MediaRecorder, vraie passerelle HTTPS
et Whisper déployé : phrase complète et mots clés présents, brouillon préservé,
23,9 s après arrêt. Silence de 3 s rejeté, aucun message modèle envoyé, cookie QA
révoqué. Services actifs, zéro redémarrage vocal, pic cgroup ~470 Mio.

Le verbe est encore altéré dans l’essai (« je vais changer » / « j’avais changé »).
Pas de prétention de transcription parfaite ou d’évaluation générale du modèle.
Microphone physique, Bluetooth et voix/accent du propriétaire non éprouvés.
Preuves : `qualification/voice/{summary,microphone-live,browser-real,
capture-regression,model-comparison,ui-regression,ui-suites,resources-after,deployment}.json`.
Reproduction opérateur : `python3 scripts/qualify-microphone-live.py` sur nora-dev.

## Micro raccordé à la voix native Codex — 30 novembre 2026

Spec `docs/specs/VOIX-NATIVE-CODEX.md`, auto-revue
`docs/reviews/2026-11-30-voix-native-codex.md`. Codex 0.167.0 : WebSocket réclame une
clé API, WebRTC v3 AVAS fonctionne avec ChatGPT Pro. Le micro utilise maintenant
ce backend natif et remplit le brouillon en direct. Aucun repli Whisper/Web Speech,
aucune clé API séparée. L’ancien service nora-voice est arrêté/désactivé sur dev.
L’interface reste une dictée avec envoi volontaire, pas la conversation orale
bidirectionnelle complète de `/voice`. Le LLM choisi dans le fil reste inchangé.

54 tests backend réussis, un groupe PostgreSQL ignoré dans la passe ordinaire ;
16 tests PostgreSQL isolés réussis, incluant exclusion de la file, déconnexion et
récupération du détenteur du verrou. Quatorze suites UI réussies, puis reprise
ciblée sur les derniers changements de composeur (requestSubmit ne peut envoyer
pendant la capture). Saisie/Prompts/pièces jointes protégés pendant la dictée,
annulation/permission tardive/changement de fil et perte heartbeat testés. Pas de
nouvelle dépendance. Check/format/build/test et vérification unités réussis.

Un profil voix distinct interdit `/`, HOME, réseau outils et écritures ; seul cwd
temporaire vide lisible. Contrôle natif : une commande témoin réussit puis la
lecture du canari privé et l’écriture sont refusées sous profil voix, sans LLM.
Le service garde les tours internes nécessaires à Codex dans la réservation de
file. Un acquittement `delegation:null` ne les supprimait pas ; cette hypothèse
n’est plus utilisée. Outils/commandes natifs interdits, échec fermé si item outil.

Produit HTTPS : vraie voix publique MINDS-14 et silence via vrai WebRTC, native
Codex et compte ChatGPT existant. Dernier essai humain : premier texte 4,916 s
(après début d’écoute, variable selon parole/réseau), finalisation 1,7 s ; phrase
reçue avec mots clés et brouillon préservé, aucun message/mission Nora envoyé.
Le temps verbal reste parfois altéré : pas de transcription parfaite prétendue.
Silence : aucune parole ajoutée au brouillon, finalisation 1,7 s. Aucun appel à
l’ancienne transcription locale ; cookies QA révoqués. Les appels modèles voix
et leurs tours internes utilisent l’abonnement, ce ne sont pas des tests « zéro LLM ».

Session close, arrêt micro/PeerConnection, arrière-plan et heartbeat privé 2 s
(timeout 5 s, sans chevauchement) évitent un flux persistant après perte de l’hôte.
Le SDK détache son sideband sans posséder la session WebRTC : sa fermeture frontend
est explicite. Le profil, les données utilisateur et les conversations sont préservés.
Micro physique et réseau du téléphone personnel non qualifiés. Preuves :
`qualification/voice/native-{microphone-live,silence-live,capture-regression,
permissions,deployment}.json`. Reproduction opérateur :
`python3 scripts/qualify-native-microphone-live.py`.

### 30 novembre — démarrage de la dictée native
Processus Codex réutilisé au maximum 120 s, sans session vocale, fil ni bail de
queue au repos. Retrait natif acquitté avant libération ; invalidation aux mutations
moteur et fallback destructif en cas d'échec. Spec :
[DEMARRAGE-VOIX](specs/DEMARRAGE-VOIX.md) ;
[auto-revue](reviews/2026-11-30-demarrage-voix.md).
Contrôles check/format/build et backend réussis (62 pass, 1 skip) ; PostgreSQL
isolé 16 pass ; suites navigateur dictée et conversations réussies.
Mesures HTTPS : avant 5,204 s et 4,520 s à froid ; après 5,134 s à froid puis
3,134 s à chaud. Voix humaine et silence transcrits sans mission envoyée ;
révocation QA et queue libre vérifiées. Preuves : qualification/voice/startup-*.json.
Mesures ponctuelles sur Chromium serveur, téléphone physique non mesuré.

### 30 novembre — YOLO, navigation et espacements
YOLO configurable globalement et par conversation, avec héritage serveur, snapshot
par mission, idempotence et permissions identiques pour les trois fournisseurs.
Migration additive 007 sauvegardée ; disponibilités d’écriture autorisées sur
l’installation, défaut global conservé en lecture seule. Le profil natif conserve
les protections des credentials, de l’UID et d’Ubuntu. Reprise après incident via
vérification et clôture explicites, sans nouvel essai automatique.

Résultats : 64 tests backend pass, 1 groupe PostgreSQL sauté par npm test ;
18 tests PostgreSQL réellement exécutés en base isolée. 14 suites navigateur
réussies, puis suite Onde ciblée après les dernières corrections. Commandes Codex
réelles : écriture hors cwd/réseau autorisés en YOLO, cache privé refusé ; schéma
et contrôle natif confirment experimentalApi requis pour les profils de permissions.
Les trois fournisseurs sont couverts par fixtures, sans génération payante.

Site HTTPS : 36 routes en 320/390/768/1440 px, contrôles sans débordement horizontal,
retours/overlays et assets cohérents. Création de conversation couverte en fixture
pour ne pas écrire dans les données réelles. QA révoquée, zéro mission ni préférence
utilisateur modifiée par la qualification ; services sains. Voix conservée.
Spec : [YOLO et navigation](specs/YOLO-ET-NAVIGATION.md). Auto-revue :
[30 novembre](reviews/2026-11-30-yolo-navigation.md). Preuves et captures :
qualification/ui/execution-navigation et qualification/native/execution-protocol.json.

### 30 novembre — lisibilité et prompts en modal
Bouton du mode d’exécution en icône accessible ; prompts en dialog sur la vue
courante, recherche et onglets fixes, édition et insertion sans perdre le fil ni
les brouillons. Insertion globale sans création de conversation. Typographie
principale 16 px (18 en grands textes), métadonnées 12 px minimum. Corps/footer
sur toute la largeur sous l’avatar ; footer sans scroll, noms longs repliables,
tokens compacts k/m avec valeur exacte disponible.
64 tests backend réussis ; pas de migration/stockage modifié. 14 suites navigateur
sur la refonte puis Onde ciblée sur les derniers ajustements. Preuves dédiées :
qualification/ui/readability-prompts. Spec : specs/LISIBILITE-ET-PROMPTS-MODAL.md ;
auto-revue : reviews/2026-11-30-lisibilite-prompts.md. Voix et permissions conservées.

Contrôle HTTPS après publication : 36 routes sur quatre largeurs, assets servis
identiques au build, zéro écriture métier/préférence ni appel modèle ; session QA
révoquée. Déploiement statique atomique, sans redémarrage API/worker/voix.

### 30 novembre — compacité et choix du projet
Spec : [Composition et projet](specs/COMPACT-ET-PROJET-DU-FIL.md).
Auto-revue : [30 novembre](reviews/2026-11-30-compact-projet.md).
Conservation des polices/contraste, header homogène, footer de bulle sur une ligne,
aucun composeur hors fil. Création avec choix projet/personnel et association d’un
fil personnel. API propriétaire/origine, identité MCP vérifiée, workspace résolu
côté serveur ; verrou de session, idempotence et refus des missions actives.
Checkpoint marqué pour restauration bornée ; relance d’un ancien workspace refusée.
Preuves du lot : qualification/ui/compact-project. Voix et modes inchangés.

Validation : check/format/build réussis, 64 tests backend (1 groupe PostgreSQL
sauté dans npm test), puis 19 tests PostgreSQL réellement exécutés en base isolée.
Les 14 suites UI passent, puis Onde et Projet rejouées sur les derniers ajustements.
Recherche du sélecteur et insertion d’un prompt vers un nouveau fil couvertes sans
envoi ; captures à 320/390/768/1440. Débordement natif du fieldset corrigé par
min-inline-size:0 et contrôlé par assertions géométriques, sans cacher le défaut.

Publication vérifiée : API/gateway/assets déployés avec sauvegarde privée préalable,
services sains. Audit HTTPS des 37 routes sur quatre formats, y compris création
en modal sans écrire un fil. Icônes du header mesurées 40 × 40, SVG 20 × 20 et
footer sans retour à la ligne. Assets identiques au build. Zéro écriture métier,
préférence ou appel modèle pendant la qualification ; cookie QA révoqué.

### 30 novembre — dates numériques dans les bulles
Date JJ/MM HH:mm sur la même ligne que le nom, même format pour les copies
partagées ; fuseau conservé, datetime ISO accessible, date invalide rendue par un
tiret. Historique MCP renommé Conversations partagées, accès toujours en lecture
seule. Spec : docs/specs/DATE-COMPACTE-BULLES.md ; auto-revue :
docs/reviews/2026-11-30-date-bulles.md. Aucun changement de stockage ou de voix.

Check, formatage et build réussis ; 64 tests backend passent (groupe PostgreSQL
sauté, stockage inchangé). Suites Onde et Données distantes réussies : date
numérique/alignement mesurés sur les formats du produit, copie partagée vérifiée,
fuseau UTC/Réunion et passage au jour suivant testés. Capture 320 px relue.
Preuves : qualification/ui/numeric-dates.

Déployé : assets seuls. Contrôle HTTPS sur cinq formats, dates et alignement
vérifiés sur les messages réels, assets identiques au build. Zéro appel modèle ou
écriture métier/préférence ; session QA révoquée. Pas de test sur téléphone physique.

### 30 novembre — sauvegarde automatique des conversations MCP
Décision explicite : tous les fils du compte sont sauvegardés par défaut, y compris
les conversations locales préexistantes à la connexion. Le worker assure le scan et
le rattrapage sans onglet ni modèle. Outbox 008 par message avec compatibilité des
anciennes opérations, reprise idempotente, compte vérifié, titres/projets CAS.
Demandes échouées/en cours sauvegardées sans réponse fictive. Interface sans opt-in
par fil, une liste dédoublonnée ; les fils uniquement MCP restent consultables,
leur import/reprise moteur n’est pas encore livré. Connexion directe provisionne
la clé Conversations automatiquement sans rotation d’une clé existante.
66 backend, 20 PostgreSQL isolés, 14 suites UI puis parcours ciblés passent.
Spec : docs/specs/SYNCHRONISATION-AUTOMATIQUE-CONVERSATIONS.md ; auto-revue :
docs/reviews/2026-11-30-synchronisation-automatique.md. Preuves :
qualification/conversation-sync. Voix, fournisseurs et permissions inchangés.

Contrôle réel après publication : 14 conversations locales rattrapées, 22 messages
utilisateur et 22 réponses (44 messages) comparés au MCP, identiques et sans doublon.
Tous les titres et références projet vérifiés, aucune génération modèle. Préflight :
clé Conversations déjà valide, zéro activation/outbox avant ce lot. Migration 008
et déploiement API/gateway/worker/assets vérifiés, sauvegarde privée préalable.
Le contrôle a révélé une attente inutile après un fil vide : le claim scanne
maintenant jusqu’à 32 fils inactifs avant de rendre la main ; test PG dédié passé,
66 backend/20 PG rejoués, worker redéployé sans changer les brokers moteur/voix.
Audit HTTPS des 37 routes sur quatre formats réussi, assets conformes, contrôle UI
sans écriture métier et session QA révoquée. Services sains. Les essais sur petit
écran sont des émulations Chromium, sans prétendre à un téléphone physique.


### 30 novembre — brouillons et corbeille des conversations
Un fil sans message envoyé reste un brouillon réservé pour conserver son ID et ses
réglages ; il est absent des listes et de la sauvegarde MCP. Premier envoi : le même
fil devient visible et synchronisé. Les copies MCP déjà liées mais toujours vides
sont archivées avec contrôle de version et vérification de lastSequence=0.
Suppression confirmée depuis la liste ou les options, corbeille serveur et
restauration. Aucun fichier projet effacé ; le MCP propose un archivage, pas un
effacement définitif. Envoi/retry/ancien lien ne ressuscitent pas un fil supprimé.
Les demandes en cours ou à réconcilier bloquent sa suppression.
Spec : docs/specs/BROUILLONS-ET-SUPPRESSION-CONVERSATIONS.md ; auto-revue :
docs/reviews/2026-11-30-brouillons-corbeille.md ; preuves :
qualification/ui/conversation-trash. Migration 009 additive, outbox durable CAS.

Validation avant publication : check, formatage et build réussis ; 67 tests backend
et 21 tests PostgreSQL isolés passent, ainsi que les 15 suites navigateur.
Capture confirmation et corbeille 320 px relues. Reprise réseau et Back/Forward
vérifiés dans le parcours dédié, zéro appel modèle. Pas de téléphone physique.

Contrôle après déploiement : migration 009, API/gateway/worker/assets publiés avec
sauvegarde SQL privée préalable. Services sains et brokers voix/moteur préservés.
Quatre copies MCP vides archivées ; dix conversations actives et 44 messages
(22 demandes/22 réponses) comparés au MCP, sans perte ni doublon. Audit HTTPS des
37 routes sur quatre formats réussi, assets identiques au build, zéro écriture
métier/modèle pendant le contrôle et session QA révoquée. Preuves :
qualification/conversation-lifecycle. Aucun fil réel contenant des messages
supprimé pour les essais. L'import/reprise exécutable MCP reste à livrer.


### 30 novembre — profils Nora séparés et connexions
Choix explicite : profils séparés plutôt que comptes différents par service. Le
profil actif est commun à cette installation ; changer demande le mot de passe
du compte cible et invalide l'accès des anciens cookies. Nouveau profil sans
historique ni adoption des copies d'un autre compte, workspace personnel distinct.
Sessions/missions/corbeille/événements/reçus et outbox cloisonnés par PostgreSQL RLS ;
le gateway dérive la portée du compte authentifié, sans accepter celle du navigateur.
Profil historique conservé ; personnalité, mode par défaut et accès outils par
profil ; prompts et brouillons navigateur séparés. Fournisseurs et skills natifs
restent communs et sont indiqués comme tels. Ce ne sont pas des tenants système :
un mode YOLO reste une permission administrateur sur la machine.
Connexions réorganisées par service, lecture Nora intégrée aux cartes Projets et
Mémoire ; déconnexion locale et reconnexion/renouvellement de clé par modal. Les
données distantes et les clés des autres applications ne sont pas supprimées.
La sauvegarde des profils inactifs attend leur réactivation.
Spec : docs/specs/PROFILS-ET-CONNEXIONS.md ; auto-revue :
docs/reviews/2026-11-30-profils-connexions.md.


Validation finale : 68 tests backend, 22 tests PostgreSQL isolés et 16 suites
navigateur réussis ; check, format et builds validés. A/B/A, mauvais mot de passe,
reconnexion refusée, persistance des déconnexions, cookies et origine, isolation
des URLs/corbeille/reçus et requêtes concurrentes par pool testés sans modèle.
Captures et preuves : qualification/profiles-connections et
qualification/ui/connections-profiles. Revue des deux captures 320 px effectuée.

Déploiement : sauvegarde SQL privée préalable, migration 010 et API/gateway/worker/
assets publiés. Contrôle HTTPS 37 routes × quatre formats, aucun débordement,
assets conformes, QA révoquée, zéro appel modèle ni modification des vrais accès.
Dix conversations et 44 messages toujours identiques au MCP ; quatre anciennes
copies vides restent archivées. Dernière correction du worker redéployée après
nouveaux tests backend ; sauvegarde réelle revérifiée. Services sains, brokers
moteur/voix inchangés. Pas de validation sur téléphone physique.


### 1 décembre — séparation complète des profils
Le profil vient de la session navigateur : plusieurs navigateurs peuvent utiliser
des comptes différents en même temps. Le changement ne déconnecte plus les autres.
Une intention de compte est vérifiée contre le cookie pour refuser les écritures
d'un onglet resté sur l'ancien profil. La liste n'expose que les comptes déjà
authentifiés dans ce navigateur. L'ancien pointeur global n'est plus utilisé.

CODEX_HOME, ChatGPT, clés API, fournisseur/modèle/fuseau par défaut, découverte et
activation des skills, installations et sessions vocales sont propres au compte.
Les nouveaux profils disposent d'une identité Unix et d'un home privé distincts,
sans copier les accès du profil initial. Worker et sauvegarde choisissent toujours
le propriétaire ; le suivi de reconnexion MCP est indépendant pour chaque compte.
Les ressources CPU/mémoire/concurrence et le binaire Codex restent communs.

Prompts, nom affiché, taille des textes, animations et conversations masquées sont
persistés côté serveur Nora par compte (API v1, révision du document et CAS par
prompt). Import des anciennes données locales sans écrasement des valeurs déjà
serveur, tombstones pour ne pas ressusciter un prompt supprimé, reçus idempotents,
modifications incertaines récupérables dans Réglages. Cache/drafts d'onglet séparés.
Ce stockage serveur ne réplique pas les clés ni les préférences entre plusieurs
installations Nora. Les fichiers AGENTS.md/SKILL.md restent des fichiers standards.
Spec : docs/specs/SEPARATION-COMPLETE-PROFILS.md ; revue :
docs/reviews/2026-12-01-separation-profils.md.


Validation livrée le 1 décembre 2026 : check, format et build réussis ; 69 tests
backend réussis (groupe PostgreSQL exécuté séparément), 24 tests PostgreSQL isolés,
17 suites navigateur ; après le garde des anciens clients, tests backend relancés
et suites capture vocale/profils rejouées avec succès. Codex natif réel qualifié sur
fixtures sans compte réel ni génération : identités/groupes/homes distincts,
skills privés, accès étranger refusé, écriture dans son workspace autorisée.
Migration testée sur installation neuve et reprise du propriétaire initial.

Déploiement coordonné API/broker/worker/gateway/assets après sauvegarde privée de
la base et de la configuration/état natif. Dernier garde publié gateway/assets.
Audit HTTPS : 37 routes × quatre formats, conversation sur cinq formats, assets
conformes, aucune écriture bloquée ni erreur, session QA révoquée. Les dix
conversations et leurs 44 messages sont identiques au MCP ; quatre anciennes copies
vides restent archivées. Aucun vrai accès n'a été changé pour les essais.
Preuves : qualification/full-profile-isolation et
qualification/ui/full-profile-isolation. Auto-revue, pas de revue indépendante ;
émulation Chromium, pas de validation sur téléphone physique.


### 1 décembre — bilan et audit de stabilisation

72 tests backend réussis (groupe PostgreSQL exécuté séparément), 25 tests
PostgreSQL isolés, 17 suites UI, quatre tests de provision privée et trois contrôles
du bundle. Types/frontières, format, build et unités systemd vérifiés. Qualification
Codex native sur fixtures sans appel modèle. Après mise à jour de la dépendance :
npm ci, contrôles/backend, PostgreSQL et qualification native rejoués avec succès.
npm audit production : zéro vulnérabilité connue au contrôle du 1 décembre.

Sauvegardes privées état/base puis déploiement API/broker/worker/gateway/assets.
Audit HTTPS : 37 routes × quatre formats, conversation sur cinq formats, assets
conformes, aucune écriture bloquée ni erreur, QA révoquée. Les dix conversations
et 44 messages sont identiques au MCP ; quatre anciennes copies vides archivées.
cross-spawn 7.1.2 vérifié dans les quatre releases actives. Vue Réglages déployée
examinée ; design Onde conservé. Pas de test humain sur téléphone physique ni de
nouvelle génération LLM. Installation complète sur nouvelle VM non exécutée.
Preuves : qualification/audit-2026-12-01.

Défauts reproduits avant correction : timeout SQL avec pool d'une connexion,
écrasement de prompt entre onglets (200 au lieu de 409), inscription d'un compte
interrompant les suivants. Doubles soumissions empêchées, contrôle fournisseurs
parallèle/regroupé avec empreinte de clé, polling masqué suspendu ; provision
privée de personnalité identique entre installation et mise à jour.
Références : docs/BILAN-2026-12-01.md,
docs/specs/AUDIT-STABILITE-2026-12-01.md et
docs/reviews/2026-12-01-audit-stabilite.md. Auto-revue, pas de revue indépendante.


## 1 décembre 2026 — reprise exécutable des conversations MCP

Livré sur dev.natio.re : « Poursuivre dans Nora » depuis l'historique du compte,
aperçu en overlay, instantané borné et provenance, projet/workspace vérifiés,
reçu unique compte/source et liaison à la conversation originale. Premier contexte
natif restauré sans checkpoint ; les messages importés ne deviennent pas de faux
runs. Modèle courant et lecture seule initiale. Copie/réutilisation vers le brouillon,
horodatages d'origine, source consultable. Refus avant modèle si la source a changé
ou si une sauvegarde précédente reste en cours. Aucun historique republié.

77 tests backend réussis, 26 PostgreSQL sur base temporaire, 18 suites UI ;
isolation native sans génération, 4 tests de provision privée, 3 de compatibilité
de rollback et 3 de validation du bundle. Types/frontières, format et build réussis,
unités systemd vérifiées. Sources et tests relus ; auto-revue documentée.

Sauvegardes privées état et SQL, migration additive 012, releases API/broker/worker/
gateway/assets coordonnées. Parcours MCP réel sur une conversation synthétique :
import/retry, absence de republication, lecture seule et détection de changement
confirmés, source synthétique archivée et fixture locale supprimée. Aucun appel
modèle réel ; pas de nouvelle conversation utilisateur ni de message généré.
Les 10 conversations existantes et leurs 44 messages sont identiques au MCP ;
les 4 anciennes copies vides restent archivées. Audit HTTPS des 37 routes sur
4 formats, conversation sur 5 formats, zéro erreur/écriture, QA révoquée.

Limites : 64 derniers messages et 64 000 caractères, contexte jusqu'à 32 échanges
dans cette borne ; pièces jointes non importées. Instantané sans fusion automatique
ni bail distant couvrant toute l'exécution LLM ; changement ultérieur encore
susceptible de créer un conflit de sauvegarde. Aucun test de génération payante
ou validation humaine du téléphone. Installation neuve/restauration intégrale
restent à qualifier. Preuves : qualification/conversation-import et
qualification/ui/conversation-import. Spec : specs/REPRISE-CONVERSATIONS-MCP.md ;
auto-revue : reviews/2026-12-01-reprise-conversations-mcp.md.


## 1 décembre 2026 — équipe de développement et délégation durable

Sept spécialistes (Atlas architecture, Iris design, Lin frontend, Milo backend,
Léa tests, Oscar revue, Sacha exploitation) avec personnalités et sept SKILL.md
portables. Les 12 portraits restent présents. Personnalité, disponibilité et
sélection des skills configurables par compte depuis Agents, en overlay ; CAS,
réconciliation d'une réponse perdue et brouillon conservé en conflit. Catalogue
runtime généré depuis les Markdown et contrôlé en CI. Skills désactivés non
annoncés à Nora et non injectés dans les tâches.

Nora est l'interlocutrice unique. Outils de catalogue/délégation réellement raccordés,
plan figé, création atomique des enfants internes, même modèle et mêmes permissions,
file/capacité/baux/fencing existants. Parent queued/infinity sans slot pendant
l'attente, reprise avec rapports bornés et synthèse Nora. Nouveau message du même
fil ne dépasse pas le lot. Annulation propagée ; effets incertains conservés,
journal consultable, relecture/version et confirmation avant clôture sans rejeu.
Aucun enfant dans la bibliothèque ou sauvegarde MCP, y compris publication manuelle.
Migration additive 013/014, réglages d'équipe RLS. Ancien rollback incompatible refusé.

79 tests backend passés, 27 PostgreSQL sur base temporaire, 20 suites UI ; 4 tests
compatibilité, 4 provision privée, 3 bundle, types/frontières/format/build et unités
systemd. Cycle Worker complet sans LLM réel : deux tours Nora et deux spécialistes,
capacité un, reprise du contexte et preuves ; tests isolation/CAS, conflits, erreurs,
annulation, retry encadré, archive/association et publication interdite des enfants.
Pair RPC vérifie la transformation du prompt de reprise ; qualification native
permissions/profils sans génération. Sept skills validés et générateur vérifié.
Auto-revue plus deux passes indépendantes, constats corrigés avant livraison.

Sauvegardes privées état/base puis API/broker/worker/gateway/assets déployés sur
nora-dev. Catalogue réel HTTPS contrôlé sans écrire les préférences ni lancer de
mission ; QA révoquée. Audit 37 routes × 4 formats, conversation sur 5 formats,
zéro erreur/écriture. Dix conversations existantes et 44 messages identiques au MCP,
quatre anciennes copies vides toujours archivées. Aucun appel de modèle réel ou
validation sur téléphone physique dans ce lot.

Limites : un lot de quatre demandes indépendantes, pas de DAG arbitraire ou de
multi-lots automatiques ; workspace partagé donc sérialisé par les protections
existantes. Modèle capable d'appels d'outils requis, pas de promesse sur tous les
modèles OpenRouter ; pas de routage/budget ou repli payant ajouté. Sous-agents
natifs Codex toujours désactivés : orchestration propre au harness. Les phases
planification/synthèse du parent apparaissent comme tentatives d'exécution dans
le journal existant ; elles ne sont pas des réponses finales séparées.

Spec : specs/DELEGATION-EQUIPE-DEV.md ; revue :
reviews/2026-12-01-equipe-delegation.md ; preuves : qualification/dev-team,
qualification/ui/dev-team et qualification/ui/delegation.

## 1 décembre 2026 — routage, quotas et limites

Modèle/niveau propre à chaque spécialiste, héritage ou gratuit strict. Quotas
réels du broker ChatGPT avec durées/reset sans supposition ; contexte issu du
dernier input natif. Limites API réservées atomiquement par compte/jour UTC,
reprises lecture seule bornées, pauses sur rate limit/indisponibilité structurés.
Aucun plafond monétaire garanti et aucun fallback payant automatique.

82 tests backend passés (groupe PG séparé), 28 tests PostgreSQL temporaires et
20 suites UI sans modèle. Types, 452 frontières, formatage, build, 5 contrôles de
compatibilité, 4 de provision privée, bundle et unités systemd contrôlés. Les
scénarios ajoutés couvrent plafonds concurrents/RLS/CAS, modèle figé, configuration
modifiée après plan, lecture/événements d'enfant via le vrai service, quotas
hebdomadaires seuls, valeurs absentes, brouillons et réponse PATCH perdue,
réouverture du modèle/niveau et quatre formats d'overlay.

Essai réel borné ChatGPT gpt-6.1-sol : un Iris, deux phases Nora, une phase enfant,
lecture seule, aucun appel API facturé. Le contrôle initial a révélé le refus
HTTP d'enfant après succès des trois phases ; accès corrigé et résultat conservé
pour vérification post-déploiement sans nouvelle génération. Cette preuve ne
qualifie pas tous les modèles OpenRouter ni une route API réelle de ce lot.

Auto-revue : reviews/2026-12-01-routage-quotas.md. Contrat :
specs/ROUTAGE-QUOTAS-BUDGETS.md. Preuves du lot : qualification/routing et
qualification/ui/routing ; données de test synthétiques et captures Chromium
émulées, pas de validation humaine sur téléphone.

Le contrôle natif de profils a également réussi sans génération : UID/HOME
distincts, comptes fournisseurs initialement déconnectés, skills privés, refus
du workspace/HOME étrangers, groupes supplémentaires supprimés et voix liée
au compte propre. Preuve synthétique : qualification/routing/tests.json.

Déploiement contrôlé après sauvegardes privées état/base : API, broker, worker,
gateway et assets actifs. Relire la fixture réelle réussie confirme par HTTPS
parent, enfant, événements et nonce final ; zéro génération supplémentaire.
Fixture réarchivée et session QA révoquée. Télémétrie réelle disponible : une
fenêtre de 10 080 minutes, aucune fenêtre de cinq heures fabriquée. Les routes et
limites du profil sont lisibles ; routage payant toujours désactivé. Préférences
et modèles globaux inchangés. Preuves : delegation-live.json, live.json et
deployment.json dans qualification/routing.

Audit HTTPS final : 37 routes × 4 formats, conversation sur 5 largeurs, zéro
erreur/écriture et session QA révoquée. Les 10 conversations et 44 messages
existants restent identiques aux copies MCP ; quatre anciens fils vides toujours
archivés. Captures synthétiques nouvelles dans qualification/ui/routing ; rapports
assainis dans qualification/routing/https-ui.json et conversation-sync.json.


## 1 décembre 2026 — tâches récurrentes horaires
86 tests backend passés, 29 PostgreSQL sur base temporaire, 21 suites UI sans
modèle. Types/486 frontières, formatage, build, 6 tests de rollback, 4 de provision
privée, 4 de bundle, unités systemd et catalogue portable contrôlés.
MCP testé avec un vrai client SDK/stdio : profil fixé, schémas stricts, clés stables,
erreurs expurgées. Calendrier : gap/fold DST, décalage fractionnaire, jours ouvrés,
cas mensuel sautant le mois du gap. File/outbox : deux horloges, reçus, reprise,
rattrapage, non-chevauchement, rotation de lots et fil occupé. Modèle du fil
préservé ; déplacement de dossier bloqué, pause/archive après suppression autorisées.
Script sur vraie fixture fichier/dossier/lien : compteurs, non-lecture des contenus,
annulation et zéro moteur/quota API. Reprise de contexte préparée après résultat.

UI : création/pause/run/archive et historique, choix explicite du modèle, brouillon
en conflit, réponse perdue réconciliée en lecture, quatre formats et menu mobile
sans scroll ajouté. Corbeille : attente du retour de navigation après Escape
avant de charger la bibliothèque, pour éviter deux navigations concurrentes.
Les essais agent sont synthétiques ; aucune génération LLM réelle dans ce lot.
Script unique readonly, pas de shell utilisateur, d'écriture automatique, de push
ou de webhook/événement. Historique UI borné à50, conservation SQL sans purge.

Spec : specs/TACHES-RECURRENTES.md ; auto-revue :
reviews/2026-12-01-taches-recurrentes.md. Preuves qualification/automations et
qualification/ui/automations.


Contrôle déployé : API/broker/worker/gateway/assets et horloge actifs après
sauvegardes privées état/base et migration016. Le premier essai réel a révélé le
contrôle strict du propriétaire des préférences ; unité corrigée pour nora-api,
api.env et aucune capacité Unix. Les deux fixtures bloquées ont été retirées.
Essai suivant réussi : script réellement envoyé par l'horloge à la file/worker,
résultat lisible, aucun appel moteur ni réservation API, clé manuelle idempotente
et horaire inchangé. Fil QA archivé et tâche synthétique retirée, session révoquée.
Le MCP installé a également répondu avec un vrai client SDK, profil fixe.
Aucune routine utilisateur activée.

L'audit réel a aussi révélé la route /taches manquante dans le matcher Caddy :
ajout ciblé avec sauvegarde privée, validation et rechargement. Un quatrième test
de bundle contrôle maintenant la couverture de toutes les routes UI par le proxy.
Les autres réglages du site restent préservés.


Audit HTTPS final : 38 routes ×4 formats, conversation sur5 largeurs, zéro
erreur/écriture et session QA révoquée. Les10 conversations/44 messages existants
restent identiques aux copies MCP. Quatre anciennes copies vides toujours
archivées. Captures synthétiques nouvelles dans qualification/ui/automations ;
rapports assainis dans qualification/automations. Aucun secret brut ni nouvelle
routine utilisateur conservés par la qualification.


## 1 décembre 2026 — événements internes
89 tests backend passés (groupe PG séparé),30 PostgreSQL sur base temporaire,
22 suites UI sans modèle puis nouveau passage ciblé de l’éditeur. Types et510
frontières, formatage/build,7 tests de compatibilité,4 de provision privée,
unités systemd et modules JavaScript embarqués contrôlés.

Tests PG : source/événement atomiques et rollback, double routeur/déduplication,
pas de replay historique ni sur échec retenté, RLS multi-profils et API stricte,
pause/versions, cycle et profondeur, éventail21 cibles limité à20, expiration24h.
Client MCP SDK/stdio :8 outils, PUT/GET règle, validation du cooldown sans requête,
profil fixe et erreurs expurgées. Les agents automatiques ont seulement la
lecture des tâches/règles ; l’écart précédent entre docs et câblage est corrigé.

UI : overlays sur320/390/768/1440, toolbar fixe, sources/cibles nommées, activation
explicite, CAS et brouillon, réponse perdue réconciliée en lecture, pause/archive,
historique/motif et ouverture de cible, tâche sans minuteur et sans heure fictive.
Indisponibilité initiale vérifiée sans faux état vide. Capture320 relue visuellement.
Auto-revue : reviews/2026-12-01-evenements-internes.md.
Preuves : qualification/events et qualification/ui/event-rules.

Limites : seuls statuts terminaux, pas de webhook/condition métier/DAG libre,
aucune écriture ou nouvelle permission.10 événements/cycle,50 règles/profil et
50 reçus/détail ; rétention SQL sans purge. CloudEvents1.0 JSON interne, pas
de transport externe. Aucun appel LLM pour qualifier cette tranche.


Déployé après sauvegardes privées état/base et migration017. API/broker/worker/
gateway/web/horloge actifs ; l’horloge garde User=nora-api sans capacité Unix.
Chaîne réelle A→événement→B réussie, une occurrence, retour B→A refusé CYCLE.
Deux scripts fermés, zéro moteur/réservation API ; client MCP installé qualifié.
Fixtures règles/tâches retirées, fils archivés et session QA révoquée. Aucune
règle utilisateur activée.

Audit HTTPS :38 routes×4 formats, conversation sur5 largeurs,61 assets JS/CSS/
images/polices identiques à la release, /taches accessible directement. Zéro
erreur/écriture et session QA révoquée. Les10 conversations/44 messages existants
restent identiques aux copies MCP. Rapports assainis dans qualification/events ;
les captures de règles sont synthétiques, les anciennes preuves sont conservées.


## 2 décembre 2026 — webhooks entrants
92 tests backend passés (groupe PG séparé),31 PostgreSQL temporaires,23 suites UI.
Contrats : specs/WEBHOOKS-ENTRANTS.md ; auto-revue explicite :
reviews/2026-12-02-webhooks.md. Aucun modèle réel appelé pour cette tranche.

Signatures : octets exacts, identité/temps Standard, secret distinct par source
et génération, rejet SHA1 GitHub ; empreinte GitHub stable malgré un delivery ID
modifié. Filtrage strict du payload Standard et absence de corps dans les métadonnées.
MCP réel SDK/stdio :10 outils, lecture sources sans outil de clé.
PG/HTTP : réception publique signée sans Bearer, anciennes routes privées protégées,
profils reçus refusés, taille413, concurrence/doublon avec même événement, conflit
d’identité, rotation idempotente et pause, invalidation pending, source/cible/versions,
RLS, minute/jour bornés et script fermé via la file sans LLM.

UI : création après réponse perdue sans doublon, génération après réponse perdue
avec même opération, activation explicite, secret masqué sans localStorage,
CAS/brouillon/relecture, profil étranger, historique et indisponibilité sans faux vide.
Petites largeurs320/390 et tablette/desktop768/1440 ; règle de source webhook nommée,
statut Reçue, badges séparés, détails longs sans débordement. Régression23 suites
puis passages ciblés Webhooks/Règles/Tâches après correction d’espacement.

Types et532 frontières, formatage/build,8 tests de compatibilité,5 tests de
provision privée et unités systemd contrôlés. Le maître local est créé une seule
fois ; droits/propriétaire/symlink/contenu corrompu sont refusés. Migration018
additive et garde de rollback. Pas de purge SQL, historique50,20 sources/profil ;
GitHub sans horodatage signé, deux corps identiques dédupliqués par source.


Déploiement après sauvegardes privées état/base et maître de signature. Migration018,
services actifs et matcher Caddy /hooks/* ajouté par mise à jour ciblée avec
sauvegarde/validation/reload. API privée non exposée. Clé maître0600/répertoire0700
nora-api, copie privée identique, nora-web et nora-engine ne peuvent pas la lire.
Maître préservé lors de la mise à jour suivante. L’horloge garde nora-api sans
capacité Unix et ne nécessite aucun chat ouvert.

Qualification réelle : POST HTTPS signé, signature invalide401, deux livraisons
concurrentes → un événement, règle → horloge → file → script réussi, zéro moteur
ou réservation API. Opération de clé idempotente, rotation révoquant l’ancien
secret et mettant la source en pause ; historique sans payload/clé, MCP installé
lisible via SDK. Fixtures retirées et fil QA archivé ; cookie QA révoqué. Aucun
webhook fournisseur ou règle utilisateur créé automatiquement.

Audit HTTPS38 routes×4 formats, conversation sur5 largeurs,62 assets JS/CSS/images/
polices identiques à la release, dépassement32KiB refusé413 en HTTPS. Les10
conversations/44 messages restent identiques aux copies MCP. Rapports expurgés
dans qualification/webhooks ; captures synthétiques dans qualification/ui/webhooks.
GitHub protocole testé avec des livraisons signées synthétiques, sans abonnement
créé dans un vrai dépôt GitHub. La qualification live utilise Standard Webhooks.


## 2 décembre 2026 — centre de notifications et push
96 tests backend et32 PostgreSQL sur base temporaire, y compris TZ=Asia/Tokyo.
Unités : allowlist/URL, vraie génération de requête VAPID/aes128gcm sans réseau,
preuve de session navigateur et invalidation après logout/expiration, cycle qui
revérifie les autorisations et ne confirme pas une réponse inconnue. SW simulé :
contenu générique, tag dédupliqué, aucune injection de payload, clic même origine.
PG : source atomique/rollback/déduplication, aucune reprise historique à l'opt-in,
CAS, RLS, lecture bornée face à une nouvelle entrée, lease/token/reprise/5 essais,
préférences, mute/re-enable sans reprise des anciens jobs et abonnement remplacé.
Les instances de moteur sont simulées, aucune génération réelle dans ce lot.

Parcours UI de notifications : centre lisible et cloche alignée320/390/768/1440,
bon fil sans génération, filtre serveur/lecture, réponse perdue et brouillon CAS,
permission tardive après fermeture sans abonnement, normalisation toJSON,
activation/test/désactivation explicites et lien d'un autre profil sans fuite.
Spécification specs/NOTIFICATIONS-PUSH.md et auto-revue explicite
reviews/2026-12-02-notifications.md. L'affichage écran verrouillé/app fermée/réseau
du téléphone utilisateur reste à qualifier après son geste d'activation.


Régression complète24 suites UI, puis nouveau passage Notifications après barre
d’outils sur une seule ligne et conservation des choix lors d’activation/vérification
d’appareil. Alignement titre/auteur du chat rétabli avec la cloche. Types558
frontières, formatage/build,9 tests de rollback,5 état privé,2 provision VAPID et
unités systemd passés. La provision VAPID ne remplace jamais une clé existante.

Déploiement sauvegardé état/base et maîtres privés, migration019, API/worker/gateway/
UI actifs et matcher /notifications Caddy validé/rechargé. Clé VAPID nora-web0600,
répertoire0700 et copie privée identique ; ni nora-engine ni nora-api ne la lisent.
Le dispatcher est supervisé avec la passerelle, sans LLM.

Essai réel : profil UUID synthétique isolé, horloge → file → script → notification
unique, mission/conversation correctes, lecture persistante, CAS et profil étranger
refusé. Zéro LLM/réservation API et zéro abonnement réel utilisé. Le premier
nettoyage a détecté le champ accountId manquant à DELETE session ; contrat corrigé,
fixture précédente archivée/nettoyée et nouveau cycle complet réussi. Notifications,
préférences et tâche synthétiques retirées ; fil technique archivé hors comptes
utilisateurs. Aucun appareil utilisateur contacté.

Contrôle HTTPS39 routes×4 formats, conversation sur5 largeurs,65 assets identiques
et manifest/SW correctement servis, sans cache privé. Les10 conversations et44
messages existants sont identiques aux copies MCP. Rapports qualification/notifications
et captures synthétiques qualification/ui/notifications. L’audit QA est révoqué.

Le push est raccordé au transport VAPID/aes128gcm et aux préférences/sessions,
mais aucune acceptation réelle d’un fournisseur ni réception OS n’est revendiquée
avant activation/test humain. Restent à valider sur téléphone : écran verrouillé,
app fermée, perte réseau puis reprise. L’interface montre En attente / Accepté par
le service / Refusé, sans confondre accepté et affiché. Voix continue/Capacitor
non modifiés dans ce lot.

## Correctif navigation — 2 décembre 2026

Deux régressions reproduites : réponse 400 de la passerelle sur
`/ui/sessions?limit=100` depuis Tâches/Règles ; ouverture tardive du formulaire
Nouvelle conversation sur Projets après un changement de page pendant le
chargement. Contrat de requête corrigé et continuations de navigation bornées
par génération/compte, y compris les navigations imbriquées et la recherche du
fil à reprendre. Les caches partagés continuent de rafraîchir la route courante
lorsqu'on revient pendant un chargement.

Spécification `docs/specs/NAVIGATION-RELIABLE.md`, auto-revue (auteur, pas revue
indépendante) `docs/reviews/NAVIGATION-RELIABLE.md`. Types/558 frontières,
formatage, build complet et96 tests backend passent (1 test opt-in ignoré).
Passe finale25 suites UI réussie, dont8 contrôles de course sur390/1440px :
aucun formulaire ou redirect tardif, Tâches/Règles, retour arrière pendant une
lecture en cours. Preuves `qualification/ui/navigation/{report,checks}.json`.
Pas de test PostgreSQL supplémentaire : frontend uniquement, aucun contrat API,
schéma SQL ou stockage modifié.

Déploiement statique atomique avec ancienne release conservée, aucun service
redémarré. Contrôle HTTPS authentifié en lecture seule : menu7 destinations sur
390/1440px, Tâches/Règles, retour navigateur et identité du fil conservée après
aller-retour ;65 assets servis identiques au build. Aucun statut HTTP en erreur,
aucune erreur JS et aucune écriture métier ou génération modèle. Session QA
révoquée par logout. Preuve `qualification/ui/navigation/live.json` ; aucune
conversation ni capture utilisateur enregistrée dans ce rapport.

## Démarrage avec ancien stockage navigateur — 2 décembre 2026

Blocage reproduit avec le vrai validateur HTTP ProfilePreferences : un champ
ancien dans l'import local est refusé avec INVALID400 ; l'exception de reprise
interrompt sessionState avant loadEngine. L'interface authentifiée sans état
moteur affiche alors Configurer Nora. Les précédents contrôles HTTPS avec un
navigateur neuf ne reproduisaient pas cet état. Le stockage réel du navigateur
utilisateur n'a pas été lu.

Reprise rendue non bloquante pour la découverte du moteur, projection des anciens
champs vers le contrat serveur avec sauvegarde brute locale immuable. Ancien
import réparé après reçu absent et rejet explicite400 uniquement, sous nouvelle
clé ; issue inconnue/reçu présent restent réconciliés sans changement de clé ni
rejeu. L'erreur400 de synchronisation ne prétend plus être un refus moteur.
Voir docs/specs/DEMARRAGE-PROFIL.md et docs/reviews/DEMARRAGE-PROFIL.md (auto-revue).

Types/558 frontières, formatage, build complet,96 tests backend et26 suites UI
passent. Après renforcement des gardes de types anciens, dernier build contrôlé
par8 scénarios démarrage et reprise ciblée complète de l'isolation des profils :
ancien document, ancien import refusé, lecture indisponible, issue inconnue,
reçu déjà présent, rien d'importable, réponse réparée perdue et types incorrects.
Sauvegardes et rechargements sans doublon vérifiés. Aucun changement backend/SQL,
pas de qualification PostgreSQL supplémentaire nécessaire.

Déploiement statique atomique sans redémarrage des services, release précédente
conservée. HTTPS390/1440px avec anciennes préférences synthétiques, véritable
moteur configuré lu4 fois, arrivée au QG après rechargements, un seul import,
sauvegarde brute conservée et66 assets servis identiques au build. Préférences
synthétiques interceptées par le vrai validateur HTTP et un stockage mémoire :
aucune écriture des préférences utilisateur réelles ni génération modèle.
Session QA révoquée. Rapports qualification/ui/profile-startup/*.json.

## Suivi de l'équipe dans la conversation — 2 décembre 2026

Premier lot de consolidation après décision de différer la voix continue et les
interruptions. Le test avant correctif reste à une seule lecture du suivi après
six secondes : la fenêtre ne se mettait pas à jour automatiquement.

Actualisation de contexte à cinq secondes minimum pendant consultation, sans
chevauchement automatique, pause page masquée/fenêtre quittée/autre compte/revue
humaine/action manuelle ; arrêt ready sans enfant actif. Numéro de lecture pour
ignorer une ancienne réponse face à une lecture manuelle, garde compte/route et
instance de fenêtre. Derniers rapports conservés sur erreur, rapports ouverts
préservés, pas de rendu si réponse identique. Modèle effectif visible s'il est
fourni ; libellés de délégation/synthèse cohérents dans chat/listes/détail, états
terminaux conservés. Réconciliation et permissions inchangées.

Types/558 frontières, formatage, build complet,96 tests backend (1 opt-in ignoré)
et26 suites UI passent. Quatorze contrôles de délégation, dont huit nouveaux de
suivi : transitions, brouillon/rapport ouvert, visibilité, erreur/reprise,
non-chevauchement et lecture manuelle prioritaire, revue humaine sans écriture,
fermeture et navigation tardives, arrêt ready. Modèle long et géométrie contrôlés
sur320/390/768/1440px, captures synthétiques conservées dans
qualification/ui/team-followup. Auto-revue dans docs/reviews/SUIVI-EQUIPE-CONVERSATION.md,
contrat dans docs/specs/SUIVI-EQUIPE-CONVERSATION.md. Frontend uniquement : aucune
modification API/SQL/worker/broker ni qualification PostgreSQL supplémentaire.

Statique publié atomiquement avec release précédente conservée et services non
redémarrés. HTTPS390/1440px : transition automatique d'un spécialiste vers succès,
arrêt de la lecture terminale et brouillon conservé à la fermeture ;66 assets
identiques au build. États et endpoints de délégation interceptés synthétiquement,
aucune nouvelle exécution de spécialiste réelle revendiquée,0écriture métier et
0appel modèle. Session QA révoquée. Rapports browser/checks/live.json dans
qualification/ui/team-followup.

## Proposition des contrôles Onde — 2 décembre 2026

Exploration isolée design/explorations/onde-controls : bandeau contexte/quotas,
détails en sheet, focus ardoise, selects custom accessibles, pied de pagination
et création de conversation avec projet facultatif/recherche. Données de modèle,
quota, conversation et projets illustratives ; aucune intégration validée par ce
livrable. L'interface produit reste celle précédemment publiée.

Prototype HTML/CSS/JS sans framework, assets approuvés et licence de police locale.
Qualification Playwright CLI :28 combinaisons vue/format sur320×568,390×844,
768×900,1440×900 ; largeur et dialog dans l'écran, pas d'erreur JS. Pagination60→120,
recherche sur220 projets et choix par clavier avec focus rendu vérifiés.
Types/frontières/format/build et96 tests backend passent (1 opt-in ignoré),
aucune nouvelle exécution modèle. Captures/rapports dans
output/playwright/onde-controls ; revue et limites d'intégration dans BRIEF.md.

Publication atomique indépendante : https://dev.natio.re/lab/controles/,
236 fichiers préexistants identiques, release précédente conservée et services
non redémarrés. HTTPS vérifié sans appel /ui et vue préservée au rechargement.
Validation graphique utilisateur attendue avant modification des contrôles produit.


## Intégration des contrôles Onde — 2 décembre 2026

Après validation de la proposition, les cinq contrôles utilisent les données et
contrats existants : ressources compactes et détails, limites séparées, focus
ardoise, sheets de choix, pied de pagination et projet facultatif avec recherche
MCP paginée. Les modèles du fil restent distincts du défaut du profil ; aucune
valeur illustrée, aucun délai simulé et aucun champ de préférences ajouté.

Types/frontières (558), format, build et96 tests backend passent (1 opt-in ignoré).
Les27 suites UI passent ; les dernières corrections de libellé accessible et de
pagination des spécialistes ont ensuite été revérifiées avec les suites ciblées
controls-integration et dev-team, ainsi que les contrôles de base complets.
La suite dédiée couvre un catalogue300 modèles,220 projets, clavier/annulation,
FormData, groupes/disabled, fermeture du parent, réponses tardives, modèle du fil,
préservation des brouillons et des projets choisis, service indisponible et
quatre formats320/390/768/1440. Captures synthétiques, rapports et bilan des
régressions dans qualification/ui/controls-integration. Aucun appel LLM.

Statique publié atomiquement sur https://dev.natio.re ; release précédente et labs
conservés, aucun service redémarré. HTTPS authentifié en lecture seule :68 assets
conformes au build, quatre formats, bandeau sans débordement, ressources/limites,
sheet de fournisseur et création/projet/Retour. Aucune écriture métier ou
requête bloquée ; session QA révoquée. Le vérificateur reproductible est
scripts/qualify-ui-readonly.py --controls (opérateur root, credentials par pipe).
Pas de nouvelle qualification téléphone physique, modèle ou PostgreSQL revendiquée.
[Spec](specs/CONTROLES-ONDE-INTEGRATION.md) et
[auto-revue](reviews/CONTROLES-ONDE-INTEGRATION.md).


## Défilement des selects — 3 décembre 2026

Blocage reproduit au navigateur CLI sur la version publiée : une molette laisse
le fieldset à scrollTop0 et le dialog coupe5444px de contenu dans628px utiles.
Le nouveau viewport div défile réellement, le fieldset conserve son rôle de groupe
et l'en-tête/recherche restent fixes. Toucher le choix courant ferme sans change ;
un choix différent émet un seul change métier.

Régression ajoutée à controls-integration : vraies commandes molette jusqu'au bas,
PageDown, touchStart/move/end CDP après retour au haut, dernière option visible
avant clic, parent immobile, même valeur sans événement supplémentaire, focus et
brouillon conservés. Listes80/7 choix, groupes/indisponibilité, recherche et aucun
résultat,320×568,390×700,768×900,1440×900 et320×400. Ces gestes sont simulés dans
Chromium, pas une validation physique de téléphone ou WebKit.

Types/558 frontières, format, build,96 backend (1 opt-in ignoré) et27 suites UI
passent. Auto-revue et preuves dans docs/reviews/SELECTS-DEFILEMENT.md et
output/playwright/select-scroll. Aucun changement de serveur/SQL/permission ni
appel LLM. Statique déployé atomiquement sans redémarrage, release précédente
conservée. HTTPS authentifié :68 assets conformes au build, défilement et choix de
la80e option synthétique dans les quatre formats,0 écriture métier,0 erreur JS,
QA révoquée. Reproduction opérateur : scripts/qualify-ui-readonly.py --select-scroll.


## Reprise des conversations — 3 décembre 2026

Historique chargé conservé après actualisation (régression avant :6 bulles puis2),
versions/dates protégées, lecteurs sérialisés par fil et par mission. Les trous
entre pages après coupure sont rattrapés jusqu'à rejoindre les messages connus,
sans remettre le curseur historique en arrière. Événements dédupliqués par séquence,
fin de flux confirmée après état terminal, caches invalidés après expiration/ABA.
Un ancien détail ne rétablit pas un ancien modèle. Reprise online/visible en module
séparé, aucune écriture/rejeu de message. Brouillons/pièces jointes préparées et
position de lecture par fil conservés dans l'onglet ; bas suivi seulement si lu.

Échec courant visible même si le global réussit, messages connus conservés et
profil déjà configuré gardé lors d'une indisponibilité. Dictée annulée avant la
bascule de fil ; pas de nouveau mode vocal. Specs/auto-revue :
docs/specs/REPRISE-LECTURES-CONVERSATIONS.md et
docs/reviews/REPRISE-LECTURES-CONVERSATIONS.md.

Types/558 frontières, format/build,96 backend (1 opt-in ignoré),28 suites UI dont14
scénarios de reprise passés.95 messages pour le gap multipage,40 pour navigation/
lecture/brouillon/pièces jointes, anciennes réponses et401 ABA retenues, séquences
dupliquées, échec fetch/reprise, masquage et fin pendant lecture. Captures synthétiques
320/390/768/1440 et rapports dans output/playwright/conversation-recovery.

Déploiement statique atomique, release précédente conservée, aucun service natif
redémarré. HTTPS authentifié :69 assets conformes au build, fil synthétique intercepté
avec pagination/poll/échec/reprise/brouillon dans quatre formats,0 écriture métier/
LLM et0 erreur JS ; QA révoquée. Vérificateur opérateur :
scripts/qualify-ui-readonly.py --conversation-recovery. Le client API web change ses
gardes locales, pas le contrat HTTP/SQL ; pas de qualification PostgreSQL requise.
Pas de démarrage entièrement hors ligne ni de réception OS physique revendiqués.

## 3 décembre — outils, skills et connexions MCP

Trois destinations reliées dans Onde : /outils, /skills et /connexions. Métadonnées des outils injectables partagées avec les factories exécutables ; provenance locale/MCP, accès modèle distinct des annonces du serveur, annotations indicatives et détails en overlay. Skills natifs et méthodes des spécialistes séparés ; dépendances explicitement non vérifiées. Recherche/filtres fixes et contexte de conversation conservé. Aucun serveur, fournisseur, skill ou droit activé au déploiement.

Découverte MCP explicite bornée à10 pages/300 outils, déduplication et signalement d'inventaire partiel. Défaut du cache après reset reproduit (4 cartes attendues,0 affichée) puis corrigé ; cache/opt-ins/états invalidés, réponse tardive ignorée après navigation. Specs, sémantique et auto-revue dans OUTILS-SKILLS-CONNEXIONS.md et architecture/CAPACITES.md.

Qualification finale : types et565 frontières, format/build,98 tests backend passés et1opt-in ignoré ;32 tests PostgreSQL sur base temporaire dédiée sous TZ=Asia/Tokyo ;29 suites UI complètes, puis6 suites pertinentes après les corrections finales ;4 validations du bundle produit. Huit contrôles dédiés à l'inventaire, captures synthétiques320/390/768/1440, recherche/alias, accès off/on, pannes partielles, skills spécialisés et cache/navigation. Aucune génération LLM.

Worker et gateway natifs publiés avec releases précédentes conservées ; API/brokers inchangés, aucune migration SQL. Horloge suspendue pour publication puis rétablie. Statique atomique et matcher Caddy /outils. HTTPS lecture seule :40routes au manifeste,71assets identiques au build, trois inventaires sur quatre formats,0écriture métier,0appel modèle, session QA révoquée. Inventaire réellement lu :12outils locaux Nora ;44outils annoncés par4MCP connectés (Projets13,Conversations14,Mémoire8,Coffre9), dont4wrappers de lecture exposables sous opt-in ;5skills natifs et7skills des7spécialistes. Aucune liste exhaustive des outils internes Codex/fournisseurs revendiquée.

Preuves : output/playwright/capabilities/{browser,regression,reproduction,live}.json et captures. Les données privées de l'utilisateur ne figurent pas dans les captures ou rapports de qualification.

## 3 décembre — ajout et exécution des MCP distants

Nouvelle bibliothèque privée de connexions MCP Streamable HTTP publiques, Bearer et OAuth public PKCE, client SDK réel. Gestion par overlay : ajout idempotent, découverte, recherche/pagination, sélection explicite, portée projet, suspension/reprise, rotation, reconnexion OAuth et suppression. Les quatre MCP intégrés restent indépendants. Courtier runtime loopback protégé ; schémas sélectionnés injectés en dynamicTools, jamais les clés. Droits/versions relus à chaque appel, annulation propagée, reçus durables et arrêt de mission pour réconciliation d’une mutation incertaine.

Contrôles finaux : TypeScript et595 frontières, format, build40routes ;108 tests backend dont107passés et1opt-in ignoré ;32tests PostgreSQL sur conteneur temporaire sous TZ=Asia/Tokyo ;30suites UI complètes, puis7contrôles MCP dédiés après les corrections d’interface ;4validations du bundle produit. Les dernières corrections backend ont repassé types/format/build et les108tests. Protocoles public/Bearer/OAuth PKCE réels sur fixture : profil, origine, issuer, expiration/rejeu, CAS, alias, schémas changés, perte de réponse, clé remplacée, issue inconnue et annulation d’appel en file. Moteur Codex simulé relié au courtier/SDK,0génération LLM.

Publication native du worker et de la gateway, puis statique atomique ; releases précédentes conservées. API et brokers moteur/voix inchangés, aucune migration SQL, horloge rétablie. Qualification HTTPS sur dev.natio.re :73assets identiques au build, création/découverte réelle de3connexions synthétiques public/Bearer/OAuth. Retour OAuth depuis un site externe sans cookie Strict au GET, reprise par POST authentifié, PKCE et sélection effective d’un outil. Inventaire sur320/390/768/1440,0erreur JS.

Le client runtime du worker déployé a appelé le courtier réel puis l’outil HTTPS synthétique :1lecture,0action,1échange OAuth. Vérification du masquage des credentials. Connexions et reçu synthétiques supprimés, session QA révoquée, proxy/processus temporaires retirés ; données existantes conservées. Ce parcours opérateur de test est explicitement limité aux fixtures de son nonce ; il n’utilise pas le vérificateur de lecture seule pour faire des écritures.

Preuves : output/playwright/mcp-connections/{browser,regression,live-browser,live-runtime,live}.json et captures synthétiques. scripts/qualify-mcp-connections.py --fixture-only reproduit la qualification déployée. [Spec](specs/AJOUT-CONNEXIONS-MCP.md), [auto-revue](reviews/AJOUT-CONNEXIONS-MCP.md).

Limites : HTTPS public uniquement ; stdio/réseaux privés, clients OAuth confidentiels et outils externes des sous-agents/automatisations non raccordés dans ce lot. Annotations de lecture indicatives. Aucun fournisseur tiers réel ni toutes les combinaisons LLM/MCP certifiés par les fixtures. Les notifications sur téléphone verrouillé/fermé ou après reprise réseau restent une qualification physique distincte.

Contrôle HTTPS final en lecture seule après nettoyage :73assets conformes, quatre formats et inventaires intégrés préservés (12outils locaux,4wrappers de lecture,44outils annoncés par4MCP connectés,5skills natifs et7skills des7spécialistes).0écriture métier,0appel modèle,0erreur JS ; session QA distincte révoquée. Preuve : output/playwright/mcp-connections/live-inventories.json.

## 3 décembre — unification des services MCP du compte et des ajouts

Registre privé, découverte, session SDK et courtier communs pour Projets/Conversations/Mémoire/Coffre et les serveurs ajoutés. Clés du compte référencées sans copie ; choix des outils, portée et suspension dans le même overlay. Les quatre lectures historiques seules sont importées, une fois ; aucun autre grant implicite. Rotation/déconnexion, modification de schéma et CAS restent contrôlés. Les wrappers directs ont quitté la composition et le catalogue de production : /ui/tools annonce12outils locaux ; les outils MCP viennent du registre réel, sans doublon.

Les appels applicatifs utilisent ce même gestionnaire sous une liste fermée de méthodes. Retirer un outil à Nora ne coupe pas la sauvegarde ; suspendre la connexion bloque aussi ses accès applicatifs. Le worker passe par le courtier authentifié pour les deux usages. Droits/clé relus juste avant envoi ; conflit/refus et mutation inconnue sans rejeu préservés. Sous-agents sans MCP, automatisations limitées aux quatre lectures historiques sélectionnées.

Défauts repérés/corrigés : découvertes concurrentes initiales avec anciennes versions, limites applicatives4Mio avant parsing, erreur de courtier différenciée lecture/écriture et mauvais fichier de secret du worker natif. NORA_WEB_TOKEN_FILE est désormais explicite dans l’installation et la mise à niveau ; la qualification utilise l’environnement du worker réellement démarré. Regroupement des adaptateurs dans modules/mcp-connections/data, frontières de modules respectées.

Types/609frontières, format/build40routes,110tests backend passés et1opt-in ignoré ;32PostgreSQL sur base temporaire TZ=Asia/Tokyo ;30suites de régression et la nouvelle suite unifiée (31 au total, ajoutée au runner). Quatre contrôles dédiés unifiés, trois nouveaux tests backend couvrant SDK réel et courtier,10tests de compatibilité du déploiement,5d’état privé et4du bundle produit. Dernière correction du secret : backend/check/format/build repassés, suite unifiée repassée.0génération LLM.

Déploiement worker/gateway/statique avec archive privée vérifiée de l’état web et sauvegarde des réglages natifs ; fichiers d’installation/credentials des comptes identiques à l’archive. Brève barrière aux écritures UI pendant la transition, retirée ; API et brokers moteur/voix inchangés, pas de migration SQL, horloge rétablie. Garde de rollback empêchant une ancienne release de reprendre les anciens opt-ins après modification des grants.

HTTPS réel :73assets conformes ; quatre services connectés avec13/14/8/9outils. Les2lectures Projets et2lectures Mémoire préexistantes conservées ; Conversations/Coffre à0outil autorisé. Lecture applicative réelle de projets ET invocation réelle d’un outil Projets sélectionné via le client du worker déployé et le même courtier. Aucune donnée privée de projet retenue dans les rapports ou captures.

Régression public/Bearer/OAuth PKCE :3connexions synthétiques créées/découvertes, retour externe sans cookie Strict au GET puis POST authentifié,1lecture d’outil synthétique/0action/1échange OAuth. Mutations limitées aux fixtures ; connexions et reçus synthétiques retirés, sessions QA révoquées, proxy/processus temporaires supprimés. Lecture seule finale des trois inventaires sur320/390/768/1440,0erreur JS ;12outils locaux,44annoncés par4MCP,5skills natifs et7skills des7spécialistes.

[Spec](specs/UNIFICATION-MCP.md), [auto-revue](reviews/UNIFICATION-MCP.md), preuves output/playwright/unified-mcp/{browser,regression,deployment,live,live-browser,live-runtime,live-inventories}.json et captures synthétiques. deploy/ubuntu/deploy-unified-mcp.py réalise la transition sauvegardée ; scripts/qualify-mcp-connections.py --fixture-only limite ses mutations aux fixtures et vérifie aussi des lectures intégrées réelles.

Limites inchangées : stdio/réseaux privés, clients OAuth confidentiels et outils externes supplémentaires des automatismes/sous-agents non raccordés. Pas de certification de tous les tiers/modèles ni de génération payante dans ce lot. Notifications physiques après verrouillage/fermeture/reprise réseau toujours en attente.

## 3 décembre — onboarding et identité par profil

[Spec](specs/ONBOARDING-IDENTITE.md), [architecture](architecture/IDENTITE-ASSISTANTE.md), [auto-revue](reviews/ONBOARDING-IDENTITE.md), [audit des 40 vues](reviews/AUDIT-IDENTITE-40-VUES.md).

Compte → Fournisseur → Modèle → Identité : progression commune, reprise d’onglet sans secret, brouillon conservé à deux rafraîchissements successifs, modèle/effort vérifiés, préférences confirmées avant succès final du moteur. Connexion MCP existante conservée, aucun réonboarding forcé ni service déconnecté réactivé. Nom et quatre portraits existants choisis à la configuration et dans Réglages, par compte ; marque du logiciel et contenus utilisateur inchangés. Le nom est capturé dans les instructions des nouvelles missions ; les spécialistes réaffirment leur propre identité, même avec le contexte de la coordinatrice.

Types et 610 frontières, format/build 40 routes ; 113 tests backend dont 112 passés et un opt-in ignoré ; 32 PostgreSQL sur conteneur temporaire sous TZ=Asia/Tokyo. Pool de taille un, révisions et isolation du nom vérifiés ; contrat final des spécialistes vérifié dans la délégation réelle PostgreSQL. 32 suites UI passent ; après la dernière clarification des libellés de style, suites personnalités et identité/audit repassées. Dernier correctif backend : types/format/build/backend et PostgreSQL repassés. Onze tests de compatibilité de déploiement, cinq d’état privé et quatre du bundle passent.

Captures du HTML réel en 320/390/768/1440, noms longs, retour de sauvegarde perdu, erreur puis correction, second navigateur et profil différent. Contrôle géométrique Onde : titres/auteurs alignés, bulles pleine largeur, composeur, overlays et dates numériques préservés. Audit structurel de 40 vues en 320/1440 ; les états de services volontairement indisponibles ou sans sélection sont distingués des états métier remplis couverts par leurs suites. Aucun appel de génération LLM.

API, passerelle, worker et statique publiés avec archive privée vérifiée ; credentials de compte inchangés, barrière temporaire retirée et horloge rétablie. Aucun nouveau SQL de migration ; préférences JSONB existantes, garde empêchant le retour à un validateur ancien incompatible. Les cinq services sont actifs.

HTTPS : 76 assets identiques au build, parcours d’identité et audit synthétiques interceptés, moteur du compte existant réellement prêt, aucune écriture métier ni génération. Inventaires réels conservés : 12 outils locaux, 44 outils annoncés par les quatre MCP connectés, 5 skills natifs et 7 spécialisés. Sessions QA révoquées. Aucun compte réel créé ou renommé pour les tests. Preuves et captures dans output/playwright/onboarding-identity.

Les tests ne prétendent pas qualifier tous les modèles ni la réception des notifications sur téléphone verrouillé/fermé ou après retour réseau. Ces limites restent distinctes de ce lot.

## 3 décembre — proposition d’avatars et analyse des profils

Proposition isolée dans design/avatars-editorial-v1 : avatar Nora actuel conservé à l’identique par région CSS, trois nouveaux PNG exclusifs et planche alternative de douze identités. Génération via outil intégré image_gen, prompts/références archivés ; quatre images RGBA avec alpha0..255, trois portraits1254×1254 et planche1448×1086. Captures Chromium de composition HTML avec fonds Onde, polices locales et absence de débordement à390px ; revue visuelle sur fond clair. La planche n’est pas encore douze portraits unitaires intégrés au runtime.

Analyse sourcée des sept profils actifs et quatre identités disponibles : responsabilités et traits existants, limites de différenciation, gabarit proposé et distinctions AGENTS.md/Agent Skills/configuration de sous-agent/A2A. Bibliothèque Agency Agents examinée comme inspiration, sans installation ou attribution automatique de droits. Voir docs/reviews/IDENTITES-ET-STANDARDS-AGENTS.md. Aucun code métier, rôle, permission ou visuel du produit en ligne modifié dans ce lot ; aucun test PostgreSQL nécessaire.

Vérifications de ce lot documentaire/visuel : types/frontières, format et build passent, 112 tests backend passent et un opt-in est ignoré ; captures du prototype et métadonnées alpha contrôlées. Aucune régression UI complète relancée pour des fichiers non consommés par le produit. Prompts, PNG et validation.json archivés avec la proposition.

## 3 décembre — catalogue et portraits humanoïdes

 types et 620 frontières, format, build, 114 tests backend réussis et un opt-in ignoré ; 33 tests PostgreSQL temporaires sous TZ=Asia/Tokyo. Les 33 suites UI ont réussi en deux tranches après correction de l’ancienne assertion d’atlas ; les trois suites catalogue/équipe/identité ont ensuite été repassées sur le dernier build. Quatorze contrôles de compatibilité, cinq d’état privé et quatre du bundle passent. Aucun appel de génération LLM pendant la qualification.


Spec : specs/AGENTS-CRUD-ET-AVATARS.md ; auto-revue : reviews/AGENTS-CRUD-ET-AVATARS.md ; architecture : architecture/CATALOGUE-AGENTS.md. Nouveau CRUD en overlay, profils structurés réellement compilés pour les prochaines délégations, retrait/restauration par compte, quatre portraits Prisme/Sillage et sept visages approuvés conservés. Sources et planches dans design/avatars-humanoides-v2 ; captures réelles dans output/playwright/team-catalog.

Publication vérifiée : migration020/API/gateway/worker/statique, sauvegarde privée et archive vérifiées, credentials de compte inchangés, instructions de coordination par défaut mises à jour sans remplacer un fichier personnalisé, barrière retirée et horloge rétablie. CRUD HTTP réel dans un compte synthétique nettoyé ; HTTPS en quatre formats, 87 assets identiques au dernier build, sessions QA révoquées. Inventaire réel inchangé : 12 outils locaux, 44 annoncés sur quatre MCP connectés, 5 skills natifs, 7 spécialisés et 7 agents. Aucun appel de génération LLM. Rapports dédiés : output/playwright/team-catalog.

## 3 décembre — avatars validés et audit global

Code qualifié : portraits humains/bots et six Nora dont Prisme féminin ; menu commun corrigé, accès Mémoire/Personnalité et contexte de navigation explicite, ancien lien modèle ramené au sélecteur du fil, ressources absentes ramenées aux listes, Prompts actifs filtrés sur le fil explicite. Types621frontières, format et build ;114backend+1opt-in ignoré,33PostgreSQL temporaires TZ=Asia/Tokyo,15compatibilité/5étatprivé/4bundle. Les33suites UI passent en deux tranches18+15 après correction du menu court ; identité/Onde/continuité repassées après le dernier correctif de portée des Prompts. Audit structurel40entrées×4formats, captures et contrôles de destinations/clavier distincts des parcours métier remplis. Voir reviews/AUDIT-GLOBAL-ET-AVATARS.md et reviews/AUDIT-GLOBAL-PARCOURS.md. Publication/HTTPS et sauvegarde GitHub à attester par les rapports finaux de output/playwright/global-audit.

Publication finale vérifiée sur dev.natio.re : source c3e43ae, sauvegarde privée et archive vérifiées, credentials de compte inchangés, barrière retirée, horloge rétablie et cinq services actifs. Aucune nouvelle migration SQL ; six avatars validés et persistés via HTTP réel dans un profil synthétique nettoyé, reçus rejoués sans doublon et autre profil isolé. HTTPS :79assets conformes au build,160vues/format et contrôles de contexte/clavier/Prompts passent ; moteur réel toujours prêt, sessions QA révoquées. Inventaire réel inchangé :12outils locaux,44annoncés sur4MCP connectés,5skills natifs et7spécialisés. Aucun appel de génération de conversation pendant ces tests. Rapports et captures dans output/playwright/global-audit.

## 4 décembre — fiches agents unifiées

Spécification : docs/specs/FICHES-AGENTS-UNIFIEES.md ; architecture : docs/architecture/CATALOGUE-AGENTS.md ; auto-revue explicite : docs/reviews/FICHES-AGENTS-UNIFIEES.md.

Types et624frontières, format, construction,116tests backend (115passés,1opt-in ignoré),33PostgreSQL temporaires sous TZ=Asia/Tokyo,16compatibilité,5état privé et4garde du bundle réussis. Régression33suites navigateur par tranches20+8+5, avec identité requalifiée après la garde de sauvegarde du mode. Les anciens boutons/chemins des tests sont adaptés au nouveau parcours ; les invariants d’isolation/CAS/reprise restent actifs.

Nora et spécialistes utilisent une présentation de profil commune ; principal protégé, champs d’identité, personnalité, modèle/mode par défaut et surcharges de fil qualifiés. Perte de réponse, conflit avec relecture, suppression/restauration, navigateur propre, noms longs, retour de sous-éditeur et Retour navigateur couverts. Une réponse de personnalité annulée ne rouvre pas son formulaire ; une sauvegarde de mode tardive ne remplit pas un autre profil. Fiches et onglets aux largeurs320,390,768,1440.

Les limites spécialistes sont appliquées et figées avant création du fil/mission enfant ; matrice des9combinaisons et héritage testés. Aucun nouveau rôle, grant MCP ou outil externe de spécialiste activé. Pas de nouvelle migration SQL ; rollback ancien runtime ignorant les limites bloqué. Pas d’appel LLM ni de qualification physique microphone/notifications dans ce lot.

Preuves : output/playwright/unified-agents. Publication native et vérifications HTTPS suivies ci-dessous après sauvegarde.

Publication du lot confirmée en HTTPS : source 7c44124 et81assets contrôlés. Sauvegarde privée et archives vérifiées, credentials existants identiques et horloge restaurée. API réelle CRUD/CAS/reçu/retrait/restauration, mode persistant et principal protégé testés sur un profil synthétique ensuite nettoyé. Fiches et onboarding requalifiés sur le site avec mutations interceptées, moteur natif prêt et sessions QA révoquées. Inventaire MCP réel conservé (12locaux,44annoncés sur4connexions,5skills natifs et7d’équipe). Voir output/playwright/unified-agents/publication.json.

Retouche finale d’accord du compteur de skills après revue visuelle : types/format/build/backend et parcours spécialistes repassés, sauvegarde native et trois contrôles HTTPS renouvelés. Source finale déployée7c44124 ; preuves actualisées dans le même dossier.

## 4 décembre — bootstrap Ubuntu22+ et adresse IP

Demande et contrat : docs/specs/INSTALLATION-UNE-COMMANDE.md. Nouveau bootstrap
public avec helper SHA256, téléchargement GitHub privé sans copie de token,
révision figée, archive bornée, construction sous UID séparé et services natifs
complets. Nouvelle commande administrative d’adresse avec sauvegarde/reprise.

Tests locaux du contrat :19cas, dont une reprise root de sauvegardes ;
adaptation réelle Caddy2.11.9 sur IPv4/IPv6/TLS interne. Image PostgreSQL18.4
épinglée confirmée comme index OCI contenant amd64 et arm64 par le registre
officiel ; pas de remplacement de l’image du serveur existant. Les résultats natifs, HTTPS public et publication sont détaillés ci-dessous.


Matrice native **47313833505**, source1788e09 : quatre installations complètes
réussies, Ubuntu22.04/24.04/26.04 x86_64 et Ubuntu24.04 aarch64. VM GitHub
prééquipées, avec /opt protégé dans la préparation du test et ancien Node écarté :
Node24.22.3 est téléchargé et vérifié par l’installateur. Docker est préinstallé
dans cette première matrice ; l’essai de provisionnement Docker neuf est suivi séparément.

Sur chacun : services natifs actifs, base neuve migrée et CRUD/reçus/isolation des
profils réels, sandbox Codex0.167.0 dans les trois modes sans génération, HTTPS sur
IP loopback avec racine interne explicitement approuvée, lien à usage unique et
cookie sécurisé, refus d’origine, seconde installation sans régénérer les clés,
changement d’adresse aller/retour préservant les données et redémarrage sain.
Les19tests du contrat passent aussi sur chacune des quatre VM.

Le certificat IP **public** a été émis/vérifié séparément sur nora-dev via un
endpoint temporaire : chaîne de confiance système et SAN IP confirmés, durée
environ160h, configuration retirée et origine dev.natio.re conservée. Ce test ne
doit pas être confondu avec le TLS interne des VM GitHub. Node depuis zéro et
son second lancement sont également qualifiés dans un Ubuntu22 jetable ; cette
vérification de composant n’est pas une installation systemd dans un conteneur.

Gates du lot :624frontières/types, format/build,116backend dont115passés et1opt-in
ignoré,19contrats root réussis, syntaxe Bash. Ubuntu22 a révélé le helper système
Bubblewrap0.6 et les droits777 propres aux runners GitHub : reproduction réelle,
helper Codex épinglé dans un PATH privé et refus des ancêtres modifiables ; aucun
binaire système ni sysctl relâché. UFW inventorie aussi les sockets SSH.

Bootstrap générique publié sur https://dev.natio.re/install.sh ; helper conforme
au source et SHA256 intégré vérifié.99fichiers publics contrôlés par HTTPS,
onboarding requalifié avec API interceptée,0écriture métier/LLM et session QA
révoquée. Les services existants restent actifs et l’installation historique
n’a pas été remplacée. Preuves : output/qualification/bootstrap.

Limites : VM prééquipées, pas une collection d’images Ubuntu minimales vierges ;
les arrêts à chaque étape du bootstrap ne sont pas tous injectés. Seconde
installation terminée et reprise du journal d’adresse testées, code de reprise
partielle livré. Pas de nouveau test physique microphone/notifications, ni de
restauration complète ou de mise à jour automatique des installations historiques.


Essai supplémentaire réussi sur Ubuntu22.04, source34814b1 et job144979723966 du
workflow47315017568 : Node **et** Docker/Compose retirés de la seule VM de test,
puis bootstrap public, téléchargement GitHub privé et dépendances officielles
installées. Qualification native complète et19contrats réussis,0appel LLM.
Preuve dédiée : output/qualification/bootstrap/fresh-docker-ubuntu22.json.
Cette étape n’a modifié aucun Docker, Node, compte ou volume du serveur de dev.

Confirmation finale : workflow47315017568, source34814b1, **quatre jobs réussis**.
Ubuntu22.04/24.04/26.04 x64 et24.04ARM ont de nouveau passé toute la qualification
native et19contrats chacun. Le job Ubuntu22 exerce les dépendances Docker neuves ;
les trois autres conservent Docker préinstallé. Le rapport native-matrix.json
consigne cette seconde matrice et référence la première, sans les confondre avec
le test de certificat IP public.


## 4 décembre — dépôt public et install.sh versionné

Demande explicite de publication : natiojerome/nora-codex-mobile est devenu
public. install.sh est versionné/exécutable à la racine et se télécharge depuis
raw.githubusercontent.com, avec le helper GitHub vérifié par SHA256. L’ancienne
entrée locale et l’alias web utilisent ce même script ; aucune dépendance au
serveur dev.natio.re pour installer depuis GitHub.

Analyse Gitleaks8.30.1 des146commits préexistants :24alertes revues,22empreintes
SHA256 d’assets JS, une clé de stockage local de maquette et une prose Web Push.
Aucun de ces constats n’est un credential. Les deux diffs de code sont également
analysés sans détection. .nora reste hors Git, aucune réécriture d’historique.

Le premier essai anonyme a révélé le quota REST partagé sur une VM GitHub : ce
chemin est remplacé par git ls-remote dans un contexte privé sans config globale,
système ou locale héritée, puis codeload direct. Un SHA explicite évite même la
résolution Git. Le support authentifié des forks privés reste séparé.

Types624frontières/format/build,115backend+1opt-in ignoré et20contrats root passent.
Lecture anonyme du script/helper et de l’archive réelle, intégrité, exclusion de
l’état local, alias web identique au script GitHub et --check réels confirmés.
Source qualifiée f026168 ; résultats natifs sans jeton dans le workflow47334191324
et preuves dans output/qualification/public-repository. Le runtime et les données
historiques du serveur de dev ne sont pas remplacés.

Confirmation finale : workflow47334191324 **réussi sur les quatre VM** Ubuntu22.04,
24.04,26.04 x64 et24.04ARM. Entrée install.sh téléchargée depuis GitHub, aucun
credential GitHub fourni à l’installateur, archive publique directe et installation
complète. Le script canonique et le wrapper sont également contrôlés dans chaque
release installée. Les20contrats passent sur chaque VM ;0appel LLM. Rapports :
output/qualification/public-repository/native-matrix.json et anonymous-readback.json.

## 7 décembre — noyau MCP requis et interface commune

Une même carte et un même overlay pour tous les serveurs MCP. Projets, Mémoire et
Conversations portent le statut Obligatoire ; le Coffre et les ajouts restent
facultatifs. Le backend refuse leur suspension, suppression et déconnexion,
y compris par les routes de compatibilité. Les grants modèle restent indépendants.
Les anciens profils suspendus sont réparés sans nouveau grant ; une connexion
explicite répare les clés essentielles manquantes sans réactiver le Coffre retiré.

Vérification des types et627frontières, format et build40routes réussis, également
check/build sur nora-dev. Tests sur nora-tests :116backend réussis et1opt-in ignoré ;
les5tests ciblés sont repassés après ajout des assertions HTTP409 et de réparation
de profil. PostgreSQL temporaire dédié :33contrôles réussis, image18-alpine déjà
présente. Aucune base existante utilisée.

Sept suites navigateur réussies : connexions MCP ajoutées, unifiées, inventaire,
onboarding, identité, isolation de profils et contrôles. Même composant pour les
services/ajouts, grants réels via fixture SDK, profils A/B/A, annulation sans
écriture, erreur de mot de passe, suspension facultative et reconnexion qualifiés.
Formats320/390/768/1440 ; captures synthétiques inspectées sur petit écran.
L'ancien test connexions-profils utilise désormais cette même suite de cycle de
vie, au lieu de conserver un deuxième faux parcours de connexion.

Publication native avec sauvegarde privée vérifiée ; credentials de compte
inchangés, barrière temporaire retirée et services rétablis. Contrôle HTTPS depuis
nora-tests : hash JS conforme au manifeste publié, trois services requis actifs,
quatre overlays vérifiés sur les quatre formats,0erreur navigateur/écriture
métier/appel LLM. Session QA révoquée. Preuves sans secret :
output/playwright/mcp-core/{qualification,browser,deployment,live}.json et captures.
Auto-revue : docs/reviews/MCP-CORE-ET-INTERFACE.md. Une panne externe reste possible
et produit un état de réparation ; ce statut ne garantit pas la disponibilité.

## 8 décembre — audit global et remise en état des tests

Référence de départ6b66b76, identique au checkout déployé. Revue du code, structure,
installateur, scripts, plans et état des services ; bilan courant dans
BILAN-2026-12-08.md. Les anciens plans sont historiques, pas une liste des manques
actuels. Auto-revue sans revue indépendante ; aucune modification du runtime.

Le dernier pipeline47754101508 était rouge sur test:ui malgré les contrôles
précédents verts. Cause identifiée dans le scénario de reprise MCP : check() pouvait
accepter une valeur temporaire pendant le chargement du détail. Attente du contrôle
actif/de l'état suspendu, délai de fixture250ms et confirmation persistée ajoutés.
Le passage complet a ensuite retrouvé les fixtures remote-data/memory/conversations
encore basées sur des switches/liens retirés ; adaptation au contrat commun ou à
l'état dégradé explicite, sélection des grants déjà couverte par le vrai courtier
SDK. Le test voix crée désormais son dossier au lieu de dépendre d'un rapport
historique déjà présent. .nora est maintenant ignoré par Git, contenu conservé.

Résultats nora-tests : types627frontières, format, build40routes ;116backend réussis
+1opt-in ignoré ;33PostgreSQL dédiés/jetables sousTZAsia/Tokyo, image18-alpine ;
20contrats installateur (1ignoré faute de.git temporaire, contrat d'archive repassé
séparément sur nora-dev),5étatprivé,16compatibilité,4bundle et unités systemd.
Catalogue portable7agents/7skills conforme.33exécutions UI vertes par tranches et
recontrôle des suites corrigées ; l'entrée connections-profiles réutilise unified-mcp.
Les échecs initiaux restent documentés. npm audit --omit=dev :0vulnérabilité déclarée.

HTTPS réel, lecture seule :4formats, noyau requis actif, overlays et hash JS
conformes,0écriture métier/0LLM, session QA révoquée. install.sh --check sur dev
réussit et le helper téléchargé a l'empreinte attendue ; aucune nouvelle installation
native complète n'est revendiquée. Dernière matrice native :4décembre/f026168.

Le serveur de test a son disque racine plein ; tests exécutés dans un tmpfs dédié,
sans supprimer les données des autres projets. Ce défaut d'exploitation reste
à traiter. Les5services Nora sur dev sont actifs ; échec cloud-init-hotplugd distinct.
Pas de benchmark de latence LLM/mobile ni de validation physique push/microphone.
Preuves : output/qualification/audit-2026-12-08 ; contrôle GitHub du correctif séparé.

Contrôle indépendant final : CI47991246640 surfbf9a24 **en échec** sur
project-workspaces.mjs:337, après les scénarios MCP corrigés désormais passés.
Nouvelle conversation du projet après réconciliation d'un envoi : bulle attendue
absente, dialogue du précédent envoi incertain encore présent. Le scénario avait
réussi dans les tranches nora-tests ; course entre visibilité de l'historique et
acquittement du reçu suspectée, cause non confirmée. Aucun correctif de runtime ni
augmentation arbitraire de timeout. La CI complète reste rouge et la qualification
globale n'est pas déclarée réussie. Prochaine priorité concrète, suivie dans le
projet. Preuves finales ci.json et overallQualificationPassed=false dans summary.json.

## 8 décembre — lisibilité MCP et compte dans Réglages

Menu/onglet/titre MCP cohérents, sélection de profil déplacée vers Réglages avec
rechargement complet après changement. Cartes avec statut distinct, compte des
outils et portée explicites, URL conservée dans le dialog de configuration.
Aucun changement des contrats API, des cookies ou des permissions.

Sur nora-dev : check (627 frontières), format:check, build40routes ;116tests backend
réussis et1opt-in ignoré. Suites UI unified-mcp, mcp-connections, capabilities et
conversations réussies, avec SDK MCP réel de fixture, sans LLM. Sélection A→B→A
depuis un navigateur vierge, mauvais mot de passe, clés/suspension/reconnexion et
droits isolés contrôlés. Captures320/390/768/1440, noms/adresses longs, erreur de
dialog visible après défilement, conversations remplies et navigation préservées.
Les attentes textuelles des tests ont été alignées sur les nouveaux libellés ;
les échecs initiaux de libellés ne sont pas des validations produit.

Preuves : output/playwright/mcp-readability. Publication statique seulement,
ancienne release conservée. Smoke HTTPS en lecture seule et comparaison des
assets suivis dans live.json ; session QA temporaire révoquée. Aucun test SQL
requis pour ce changement exclusivement frontend. Auto-revue documentée dans
docs/reviews/2026-12-08-mcp-lisibilite-et-compte.md.

## 8 décembre — MCP compacts et filtres

La liste MCP remplace les sections par Tous/Essentiels/Facultatifs et une recherche
nom/adresse insensible aux accents. Barre fixe commune avec Outils/Skills.
Cartes compactes avec icône, nom, état et fraction d’outils autorisés ; toucher ou
Entrée ouvre le dialog existant. Plus de descriptions ni de faits détaillés dans
la liste. Les accès essentiels et les contrôles de gestion restent conservés.

Sur nora-dev : check627frontières, format:check, build40routes ;116backend réussis
et1opt-in ignoré ;4suites UI réussies (MCP communs, ajouts MCP, capabilities,
conversations). Recherche et filtre combinés, zéro résultat, focus de frappe,
rafraîchissement, aller-retour Outils/MCP et ouverture clavier qualifiés.
Captures320/390/768/1440, noms longs et dialogs remplis vérifiés.

Preuves : output/playwright/mcp-compact ; auto-revue dans
docs/reviews/2026-12-08-mcp-compacts-et-filtres.md. Publication statique avec
ancienne release conservée ; smoke HTTPS en lecture seule et session QA révoquée
suivis dans live.json. Aucun appel LLM ni changement API/stockage/installateur.

## 8 décembre — sélection groupée des outils MCP

Tout cocher/Tout décocher dans le dialog, ou Cocher/Décocher les résultats pendant
une recherche. La sélection couvre aussi les pages non affichées, conserve les
choix hors filtre et les checkboxes individuels. Aucun envoi ni changement de
droits avant Enregistrer les accès. États sans résultat/occupé/déjà sélectionné
désactivés ; compteur accessible synchronisé.

Sur nora-dev : check627frontières, format:check, build40routes ;116backend réussis
et1opt-in ignoré ;2suites MCP UI réussies. Enregistrement de3outils puis effacement
rechargés, annulation sans mutation, sélection123outils en brouillon avec60cases
affichées, recherche et choix hors filtre vérifiés. Ce test123outils ne prétend pas
qualifier un enregistrement au-delà du plafond existant de32. Aucune limite serveur
modifiée. Captures320/390/768/1440 et dialog rempli ; auto-revue documentée.

Preuves : output/playwright/mcp-bulk ; spec MCP-SELECTION-GROUPEE.md ; auto-revue
docs/reviews/2026-12-08-mcp-selection-groupee.md. Publication statique avec release
précédente conservée. Smoke HTTPS en brouillon/lecture seule, accès réels inchangés
et révocation QA suivis dans live.json. Aucun appel LLM ni changement API/stockage.

## 8 décembre — warnings DevTools source maps

Cause : le frontend héritait sourceMap=true, alors que le déploiement exclut
*.map. main.js et primary-agent.js publiés conservaient des références404.
Surcharge sourceMap=false limitée au workspace web, reconstruction et publication
statique atomique ; backend et politique de déploiement conservés.

Sur nora-dev : check627frontières, format:check, build40routes ;116backend réussis
et1suite optionnelle ignorée ;4gardes produit réussies. Inspection68JS du build :
0sourceMappingURL et0map frontend, maps backend toujours présentes.

Chrome/CDP en HTTPS, contexte vierge sans authentification :66modules réellement
chargés, dont main.js et primary-agent.js,0sourceMapURL. Les deux JS servis sont
identiques au build. Aucun appel LLM ni écriture utilisateur. Les anciens onglets
doivent recharger leur JS ; le débogage TypeScript frontend n’est pas revendiqué.
Preuves : output/playwright/source-maps. Contrat FRONTEND-SOURCE-MAPS.md ;
auto-revue docs/reviews/2026-12-08-source-maps.md. Aucun parcours ou service runtime
modifié, ancienne release disponible pour retour arrière.

## 8 décembre — chat enrichi et formulaires

Markdown GFM assaini : titres, emphases, listes/checklists statiques, citations,
liens, code copiable et tableaux défilables/agrandissables en Tableau ou Cartes.
Images servies par Nora/raster data affichées ; images externes en liens pour
respecter la CSP. Chemins locaux non servis affichés sans faux explorateur.
Référence : anciens ChatView/ResponsiveTable/InteractionPrompt, sans React runtime.

Blocs nora-ui version1 : choix simple, multiple et texte, validation et erreurs
locales, aucun choix prévalidé. Réponse via nouveau message du même fil et reçu
stable par compte/fil/mission/requestId ; brouillon/pièces jointes conservés sans
transmission. Envoi inconnu vérifié avec la même clé ; conflit409 lu dans
l’historique avant abandon du reçu. Formulaires anciens inactifs et imports en
lecture seule. Consignes publiées dans le worker interactif principal, distinctes
des demandes Codex bloquantes toujours non prises en charge.

Sur nora-dev : npm ci, types628frontières, format:check, build40routes ;116backend
réussis et1suite optionnelle ignorée ;4gardes produit ;4suites navigateur ciblées
réussies. Marked18.4.1/DOMPurify3.5.1 épinglés, licences locales ; audit npm0vulnérabilité
déclarée.73JS sans sourceMappingURL ; pas de nouveau schéma SQL ni contrat API.

Captures320/390/768/1440, noms longs/réponse remplie, code et table/cards, HTML
hostile, champs/erreurs/min-max, double clic, rechargement, issue inconnue et conflit
qualifiés. Conservation des pièces jointes à partir d’un état synthétique déjà
joint ; ouverture native du filechooser non qualifiée par ce lot. Aucun appel
LLM réel, aucun credential ou historique de l’ancienne Nora migré.

Frontend publié atomiquement ; worker remplacé seulement idle, dépendances de
production issues du lockfile via npm ci, anciennes releases conservées, horloge
restaurée. Cinq services requis actifs. HTTPS : même suite riche avec seules
données interceptées côté navigateur,0écriture métier/0LLM ; contrôle séparé des
assets et71modules Chrome/CDP,0sourceMapURL. Les consignes sont bien présentes
dans la release worker ; la génération d’un formulaire par un modèle réel n’est
pas revendiquée comme testée. Preuves output/playwright/rich-chat et rich-chat-live,
spec CHAT-RICHE-ET-FORMULAIRES.md, auto-revue2026-12-08-chat-riche.md.

## 8 décembre — revue affichage et copies ciblées

Blocs commande/texte/code avec Copier, code inline et passages cités avec icône de
copie ; tableaux copiables en colonnes tabulées depuis message ou dialog. Corps
copiés sans contrôles ni délimiteurs de présentation, et sans la newline ajoutée
au code par le renderer ; la copie du message complet garde sa source. Texte
prêt à copier lisible et replié sur téléphone ; code14px. Helper commun aux copies
de messages et historiques importés, retour Copié puis libellé/icone d’origine.
Refus ou absence de Clipboard : dialog readonly avec sélection manuelle, sans faux
succès. Consignes worker complétées pour commandes et modèles prêts à copier.

Types628frontières, format:check, build40routes ;116backend réussis et1suite
optionnelle ignorée ;4gardes produit ;3suites UI ciblées (chat-copy incluant les
formulaires, conversations, conversation-import). Contenus multiligne/indentation/
accents/entités et TSV exacts, copies répétées et restauration aria, Clipboard refusé,
sélection manuelle et0POST pendant les copies.320/390/768/1440 et captures relues.

Frontend et worker idle publiés, anciennes releases conservées, horloge restaurée
et5services requis actifs. Même suite en HTTPS avec seules données interceptées
côté navigateur,0écriture métier/0LLM ; assets/CDP séparés :72modules/0sourceMapURL.
74JS sans référence de map dans le build. Aucun contrat API/SQL ou sandbox modifié.
Revue des manques : zoom/téléchargement image, port de fichiers locaux/PDF, lecture
vocale dédiée au rendu riche et coloration/maths/diagrammes restent distincts et
ne sont pas annoncés comme disponibles. Preuves output/playwright/chat-copy et
chat-copy-live ; spec CHAT-COPIE-ET-REVUE.md, auto-revue2026-12-08-chat-copie.md.

## 8 décembre 2026 — médias, fichiers du chat et projection vocale

Livré et publié sur nora-dev : zoom par taille réelle/adaptation, repli persistant,
téléchargement et erreurs d’images ; fichiers/dossiers cités via session et broker
Unix du profil ; aperçu texte copiable, PDF ouvert par le navigateur ; synthèse
sans Markdown technique ni commandes en bloc/JSON nora-ui. Pas de lecture hors
workspace ni d’images externes chargées en secours.

Contrôles : npm run check (647 frontières), format:check, build (40 routes),
npm test (121 réussis, 1 suite optionnelle ignorée), PostgreSQL temporaire dédié
(33 vérifications), 4 gardes produit. Suites chat-media (Chromium complet),
chat-copy et conversation-import réussies. Médias/fichiers sur 320/390/768/1440,
PDF réel, copies, erreurs, réponse tardive, HTML hostile et formulaires conservés.
La projection vocale/action est vérifiée avec un stub du navigateur ; pas de
qualification acoustique de chaque appareil ni d’appel modèle réel.

Smoke HTTPS sur assets déployés/données interceptées, puis vraie lecture via
passerelle/broker avec cookie et fichiers temporaires : texte, dossiers, 3 Mio,
refus des chemins extérieurs/symlinks, 404/413, origine étrangère, cookie absent
et session inconnue. Fixture supprimée et cookie de test révoqué. Les cinq
services sont actifs ; horloge restaurée et releases précédentes conservées.
73 modules navigateur sans source map morte ; aucun changement SQL, d’identifiants
existants ou de permissions du worker. Preuves : output/playwright/chat-media et
chat-media-live. Auto-revue : docs/reviews/2026-12-08-chat-medias-fichiers-voix.md.
Les limites antérieures d’images/fichiers/voix sont remplacées par cet état ;
coloration, mathématiques et Mermaid restent hors de ce lot.

## 8 décembre 2026 — correction des aperçus et de l’accès Fichiers

Le lot précédent ne qualifiait pas un aperçu local directement dans la bulle ni
un accès indépendant à l’explorateur. Correction publiée : images Markdown locales
chargées dans le fil par route binaire authentifiée, toucher ouvrant les fichiers,
téléchargement au nom d’origine ; Fichiers dans menu mobile, navigation desktop et
en-tête du fil. Panneau mobile plein écran/desktop latéral, chemin navigable,
actualisation, filtre et choix des workspaces par conversations accessibles.

Types : 647 frontières ; format/build (40 routes) et 4 gardes produit réussis.
Backend : 122 réussis, une suite optionnelle ignorée ; PostgreSQL en conteneur
temporaire dédié : 33 vérifications. Suites chat-previews (inclut les parcours médias
et formulaires), chat-copy et conversation-import réussies. Captures relues sur
320/390/768/1440. Contrat : docs/specs/CHAT-APERCUS-ET-EXPLORATEUR.md ; auto-revue :
docs/reviews/2026-12-08-chat-apercus-explorateur.md.

Qualification du site déployé avec vrai fichier temporaire, vraies routes de
fichiers/binaire et cookie temporaire : aperçu visible avant clic, téléchargement
exact, ouverture, menu, vrai dossier, filtre, copie, fil/brouillon conservés ; refus
de profil périmé, cookie absent et format actif inline. Seuls les messages sont
synthétiques/interceptés, sans créer de mission. Fixture supprimée et cookie révoqué.
Assets vérifiés contre le build : 74 modules Chrome, aucune map morte. Passerelle et
frontend publiés, horloge rétablie ; aucun changement SQL, de droits worker ou appel
modèle réel. Preuves : output/playwright/chat-previews et chat-previews-real.

Les workspaces accessibles sont ceux des conversations du compte. Ce lot ne livre
pas le registre de livrables, l’audio/vidéo ou le lecteur PDF.js de l’ancienne Nora.

## 8 décembre 2026 — fidélité des composants images et fichiers à Nora

Référence /projects/nora réellement transposée : cartes markdown-image-* et
explorateur file-explorer-* (composition, styles, palette locale, typographie et
mesures). Image encadrée/rayon8, barre compacte nom+deux icônes, repli explicite,
paysage/portrait centrés. L’image tient dans la hauteur du chat sans passer sous
le composeur. Explorateur avec retour/titre/actualiser/fermer, chemin horizontal,
recherche, icônes/type/taille/date, compteur/pied fixes ; aperçu séparé et actions
par icônes. Le retour conserve filtre et défilement. Les métadonnées viennent du
fichier réel, jamais d’une valeur fictive si elles sont absentes.

Contrat : docs/specs/CHAT-FIDELITE-NORA.md ; auto-revue :
docs/reviews/2026-12-08-chat-fidelite-nora.md. Types647frontières, format/build,
122tests backend réussis et1suite optionnelle ignorée ; PostgreSQL dans conteneur
temporaire dédié :33vérifications ;4gardes produit. Suites chat-faithful (inclut les
parcours médias/formulaires), chat-copy et conversation-import réussies.
Mesures/captures relues sur320/390/768/1440 : barre image41px (minimum40px), header62,
chemin42, lignes64, pied42, panneau min(720px,96vw) sur tablette/desktop. Deux formats
raster et27entrées avec noms longs, compteur filtré et retour vérifiés.

Frontend/broker publiés, horloge rétablie, cinq services requis actifs. Qualification
du site sur fichiers temporaires réels, routes de lecture/binaire non interceptées,
message synthétique sans nouvelle mission : image/téléchargement exact/liste à
métadonnées/filtre/aperçu/copie/fil et brouillon conservés ; refus d’accès périmé,
non authentifié et texte inline. Fixture supprimée, cookie temporaire révoqué.
75modules Chrome sans map morte, assets conformes au build. Aucun appel LLM,
changement SQL, de droits worker ou de sandbox. Preuves : output/playwright/chat-faithful
et chat-faithful-real. PDF natif et formats déjà raccordés restent inchangés ; aucune
parité complète des services historiques n’est annoncée par cette reprise visuelle.

## 8 décembre 2026 — PDF intégré et ouvertures conservées

PDF.js6.5.438 legacy épinglé, local et chargé dynamiquement à l’ouverture du PDF,
avec worker, licences et ressources. Lecteur dans le panneau fichiers : page par
page, compteur, précédent/suivant, zoom et ajustement à la largeur, couche texte
sélectionnable. Le PDF natif et le téléchargement original restent disponibles dans
l’en-tête du fichier, indépendamment du rendu interne et en cas d’erreur.

Contrat : docs/specs/LECTEUR-PDF-INTEGRE.md ; auto-revue :
docs/reviews/2026-12-08-lecteur-pdf.md. npm ci/lockfile, check (647frontières), format,
build (40routes), 122tests backend réussis/1suite optionnelle ignorée, 4gardes produit.
Suites pdf-reader, chat-faithful et chat-copy réussies. Pas de modification backend,
API ou stockage et pas d’appel modèle ; PostgreSQL non réexécuté pour ce lot frontend.

Vrai PDF multipage : canvas non vide, pages/zoom/fit/resize, captures320/390/768/1440 ;
PDF texte sélectionnable, malformé et protégé ; moteur et worker indisponibles ;
compatibilité sans Promise.withResolvers ; fermeture et absence de worker résiduel.
Les scripts/liens actifs du document ne sont pas exécutés. CSP conservée, WASM
désactivé pour ce contexte strict ; les décodages exotiques peuvent nécessiter le
lecteur externe conservé. Source maps retirées des modules PDF vendus.

Publication frontend réversible, puis qualification réelle sur dev.natio.re avec un
PDF de8pages et la vraie passerelle/broker de fichiers : rendu, navigation, zoom,
ouvrir dans un autre onglet et télécharger les octets originaux. Fil/brouillon et
retour au texte conservés. Messages seulement synthétiques, zéro mission créée ;
fixture supprimée et cookie temporaire révoqué. Assets conformes au build,
83modules publics .js/.mjs sans map morte ; graphe initial75modules sans moteur PDF.
Cinq services requis actifs. Preuves : output/playwright/pdf-reader et pdf-reader-real.

## 8 décembre 2026 — Promise.withResolvers dans le vrai worker PDF

Erreur remontée après le lecteur intégré : pdf.worker.mjs ne disposait pas de
Promise.withResolvers. Le précédent test retirait cette API uniquement dans Window ;
il ne qualifiait pas le contexte du worker. Correction : helper partagé pdf-compat.ts,
préambule compilé exécuté avant PDF.js dans le worker distribué. Native non remplacée,
version/protocole/CSP inchangés. Contrat : docs/specs/PDF-COMPATIBILITE-WORKER.md ;
auto-revue : docs/reviews/2026-12-08-pdf-compatibilite-worker.md.

Reproduction avant correctif : Window et script worker privés de l’API, canvas absent.
Après correctif : rendu, vrai worker actif, restauration de l’API vérifiée dans ce
worker ; aucun succès fondé seulement sur le fake-worker. Suite PDF complète réussie.
Types647frontières, format/build, 122tests backend réussis/1suite optionnelle ignorée,
4gardes produit. Aucun changement backend/API/stockage ou nouvel essai modèle.

Frontend publié et contrôlé sur PDF réel de8pages sur dev.natio.re, avec l’API retirée
avant exécution dans la page et le worker publié (interception locale au navigateur
de qualification uniquement). Vrai worker actif, pages/zoom/fit, ouvrir et télécharger
le fichier original réussis. Fil/brouillon conservés, fixture supprimée et cookie
révoqué ; cinq services actifs. 84modules publics .js/.mjs sans map morte et assets
conformes au build, 75modules dans le graphe initial. Preuves :
output/playwright/pdf-worker-compat et pdf-worker-compat-real.

## 8 décembre 2026 — navigation, en-têtes desktop et pages prompts

Fichiers est placé dans Ton espace des deux menus. À partir de 1100 px,
retour et titre partagent la première ligne ; navigation/recherche/filtres se
réorganisent en barres compactes avec retour à la ligne. Géométries d’en-têtes
mobiles inchangées à 320/390/768 px sur Outils, Skills, MCP, Mémoire et Activité.
Bibliothèque, création/modification et aperçu des prompts rendus en pages,
URLs/contextes conservés. Prompts rapides du composeur toujours en dialog.

Contrat : docs/specs/NAVIGATION-ENTETES-PROMPTS.md ; auto-revue :
docs/reviews/2026-12-08-navigation-entetes-prompts.md. Mesures et captures :
output/playwright/navigation-layout-prompts. Suites desktop-routing, Onde,
continuité, isolation des profils, identité/portée des prompts actifs et contrôles intégrés réussies avec fixtures.
Types/647 frontières, format/build, 122 tests backend réussis/une suite optionnelle
ignorée, quatre gardes produit. Aucun changement API/stockage ni appel modèle.

Frontend publié atomiquement sur dev.natio.re et mêmes contrôles de routage,
menu, géométrie et accès direct prompts réussis sur les assets HTTPS, avec API
simulées dans le navigateur (aucune écriture métier réelle). Hashes des dix
assets ciblés conformes au build, 75 modules initiaux sans source map morte.
Cinq services requis actifs, sans redémarrage. Preuves de publication :
output/playwright/navigation-layout-prompts-live et deployment-web.json.

## 8 décembre 2026 — pièces jointes persistantes et plafonds relevés

Tous types de fichiers acceptés ; 50 Mo/fichier, 20 fichiers/200 Mo par demande,
2 Go de PJ/workspace. Originaux, métadonnées v1, SHA-256, transferts idempotents
par blocs, brouillons serveur et réservations par clé d’envoi. Pas de nouveau SQL.
Aperçus image et PDF intégré, téléchargement original depuis l’historique.
PDF et DOCX/XLSX/PPTX/ODT/ODS/ODP : texte extrait borné, sans OCR ni conservation
de toute la mise en page. Formats non extractibles conservés avec un état explicite.

Types/677 frontières, format/build et quatre gardes produit réussis. 128 tests backend
réussis/une suite optionnelle ignorée, 33 tests PostgreSQL réussis sur conteneur
temporaire dédié. Suites UI attachments, rich-chat, Onde et PDF-reader réussies.
Commande Node/setpriv : extraction réelle sous nobody, groupes vidés, no-new-privs,
fichier privé hérité en lecture seule, original immuable, fixtures nettoyées.
Audit npm production : aucune vulnérabilité connue signalée. Aucun appel modèle.
Contrat : docs/specs/PIECES-JOINTES-PERSISTANTES.md ; auto-revue :
docs/reviews/2026-12-08-pieces-jointes.md. Preuves : output/playwright/attachments.

Publication engine/gateway/web réalisée avec conservation des états et des releases
précédentes ; API et schéma SQL inchangés. Vérification réelle HTTPS : fichier de
50 000 000 octets, téléchargement au SHA-256 identique, PDF/DOCX/CSV extraits par
le broker natif, image reconnue, brouillons retrouvés après rechargement. Aperçus
PDF et Office dans un navigateur réel, refus profil croisé et limite serveur 413.
Lecture d’une image originale avec l’UID/GID Unix du moteur vérifiée séparément.
Fichiers temporaires retirés, conversation de qualification supprimée via l’API,
cookie temporaire révoqué, cinq services actifs. Aucun envoi de mission LLM.
76 modules initiaux publics sans map morte ; assets ciblés conformes au build.
Preuves réelles : output/playwright/attachments-real.

## 8 décembre 2026 — gestionnaire PJ selon la référence Nora

Présentation issue de /projects/nora, sans importer son runtime React : mobile
plein écran, panneau droit 520 px à partir de 680 px, en-tête/lignes 62 px, vignettes 42 px,
nom tronqué, taille, corbeille, état vide et progression ; actions Ajouter/Terminer
fixes et notes compactes. Dépôt/persistance et API inchangés. Aperçus conservés.

Tests de géométrie et parcours 320/390/768/1440, liste 20 fichiers, pied/en-tête fixes,
fermetures (Terminer, croix, Échap, extérieur), brouillon/fil et transfert conservés,
réservation, erreurs, retrait, rechargement, historique, téléchargement et PDF/image
réussis. Types/677 frontières, format/build,128 tests backend réussis/une suite
optionnelle ignorée, quatre gardes produit. Aucun appel modèle.
Contrat : docs/specs/GESTIONNAIRE-PJ-REFERENCE-NORA.md ; auto-revue :
docs/reviews/2026-12-08-gestionnaire-pj-reference.md.
Captures et rapports : output/playwright/attachment-manager.

Frontend publié et assets HTTPS conformes au build, 76 modules sans map morte.
Vérification fonctionnelle réelle, sans interception : dépôt et rechargement de
cinq PJ, aperçus PDF/Word et téléchargements navigateur PDF/CSV réussis. Le test
avec API simulée annule son téléchargement intercepté ; la preuve de cette action
vient donc du service réel. Fixtures retirées et cookie temporaire révoqué, cinq
services actifs. Preuves : output/playwright/attachment-manager-live et
output/playwright/attachment-manager-real.


## Compteur PJ et envoi sans texte — 8 décembre 2026

Livré : pastille numérique sur le trombone, suppression de la rangée de fichiers
jointe au composeur, limites centrées et espacées. Envoi PJ seules accepté avec
libellé neutre singulier/pluriel compatible avec le contrat API existant. Condition
d’activation partagée entre rendu et synchronisation : vide, transfert, incomplet
et réservation bloquants. Pas de changement API, stockage ou worker.

Qualification : check (677 frontières), build (40 routes), format:check et tests
(128 succès, 1 PostgreSQL opt-in ignoré). Playwright attachments, rich-chat, Onde
et desktop-routing réussis. Vérifications visuelles 320/390/768/1440, nom long,
miniature chargée et réponse visible ; limites centrées et marge 16 px. Envoi PJ
seules avec espaces, compteur effacé après succès, texte + PJ, transfert/réservation,
isolation/rechargement, aperçus et téléchargement exact. Sources et services
simulés de qualification, aucun appel modèle réel. Preuves spécifiques dans
output/playwright/attachment-counter. Les preuves natives de téléchargement et
extraction du lot précédent restent valides ; aucun nouvel essai modèle revendiqué.


## Alignement Skills/Agents et bouton Envoyer — 9 décembre 2026

Livré : règles desktop à partir de 1100 px pour aligner les contrôles Skills et
le bouton du select Agents à 36 px, sans modifier les filtres mobiles. Fond vert
et icône blanche sur Envoyer, micro transparent au repos, écoute distincte ;
largeur totale de barre conservée, aucun changement des gardes d’envoi ou dictée.

check (677 frontières), build (40 routes), format:check et tests passés :
128 succès, 1 essai PostgreSQL opt-in ignoré. Géométrie des filtres validée sur
1100/1280/1440/1920 ; composeur sur 320/390/768/1440 avec bouton vide désactivé,
texte activé et bonnes couleurs. En-têtes mobiles identiques à leur référence.
Suites desktop-routing, attachments, dev-team, voice-capture et Onde passées. Dictée
qualifiée avec pair natif simulé ; aucun modèle réel appelé. Preuves spécifiques :
output/playwright/filter-send. Auto-revue dans docs/reviews/2026-12-09-filtres-et-envoi.md.


## Barres de filtres et actions communes — 9 décembre 2026

Livré : filtres Projets/Mémoire alignés en desktop à partir de 1100 px, avec une
règle partagée pour les champs et boutons des selects. Icône Actualiser 40 px
commune dans l’en-tête avant Notifications, une seule par page raccordée, y compris
après filtrage local MCP. Actives / Archives / Corbeille utilisent les segments
des autres listes. Tout marquer comme lu rejoint la barre des notifications,
icône nommée sur téléphone et libellé complet sur grand écran ; désactivé sans
non-lues. Les actions propres aux dialogs restent contextuelles.

check : 677 frontières ; build : 40 routes ; format:check conforme ; tests :
128 succès, 1 PostgreSQL opt-in ignoré, aucun échec. Contrôles de géométrie sur
1100/1280/1440/1920 pour Skills/Agents/Projets/Mémoire ; hauteur et bords communs.
Icône et slot d’Actualiser vérifiés sur neuf pages à 320/390/768/1440. Les en-têtes
mobiles n’augmentent pas en hauteur ; les filtres Projets/Mémoire gardent leur
structure mobile. Le titre reste prioritaire et le sous-titre tronqué au besoin.

Suites navigateur desktop-routing, memory, remote-data, skills, notifications,
conversation-trash, automations, personas et MCP raccordés : services de
qualification, pas de modèle réel. Vérification du curseur through et de la
lecture globale, filtres et restauration, CRUD/erreurs/reprises existants. Sources
et résultats dans output/playwright/common-toolbar ; auto-revue dans
reviews/2026-12-09-barres-actions-communes.md. Aucun changement API ou stockage,
aucun nouvel essai modèle ou PostgreSQL réel revendiqué par ce lot.


## Listes actualisables et textes utiles — 9 décembre 2026

Livré : Actualiser raccordé sur Agents, Prompts (bibliothèque/actifs), Conversations,
Activité, Recherche, Journal, Fournisseurs et l’accueil. Les autres listes métier
et l’explorateur disposent déjà de leur action. Même slot/icône, occupé et erreurs
liés à la vue/profil, doubles clics bornés. Les prompts sont relus sans migration
ni rejeu d’opération en attente ; recherche, onglet, fil et brouillon conservés.
Les notices normales de sauvegarde/profil, titres et explications redondantes sont
retirés ; attentes, erreurs, états vides et contenu des items restent visibles.

check : 677 frontières ; build : 40 routes ; format:check conforme ; tests :
128 succès, 1 PostgreSQL opt-in ignoré, aucun échec. La suite list-refresh vérifie
les neuf nouvelles vues en 320/390/768/1440, des changements côté services,
lecture seule avec opération en attente, double clic, panne/reprise sans perdre
les lignes, erreur tardive après navigation et retour, états de sauvegarde utiles.
Suites Onde, desktop-routing, dev-team et engine-setup passées également.
Une erreur de connexion reste dans son dialog, sans doublon dans la page.
Captures remplies relues : Prompts desktop et Conversations 320 px.

Services de qualification, aucun modèle réel ni écriture de mission. Aucun
changement API/stockage serveur ; pas de nouvel essai PostgreSQL réel revendiqué.
Preuves : output/playwright/list-refresh. Auto-revue :
reviews/2026-12-09-listes-textes-utiles.md. Inventaire des pages :
specs/LISTES-ACTUALISABLES-ET-TEXTES-UTILES.md.


## Réglages compacts — 9 décembre 2026

Livré : une page, trois onglets Général / Notifications / Système, URL partageable,
clavier et en-tête fixe. Déconnexion directe, champs compte/affichage compacts,
notifications et appareil intégrés, défauts et fournisseurs sans quitter la vue,
diagnostic repliable. Les chemins Session/Moteur et favoris historiques sont
réorientés sans ajouter d’étape. Les 40 routes du manifeste incluent ces chemins
de compatibilité ; aucune ancienne vue Session/Moteur n’est présentée.

check : 677 frontières ; build : 40 routes ; format:check conforme ; tests :
128 succès, 1 essai PostgreSQL opt-in ignoré, aucun échec dans l’exécution finale
sur artefacts compilés sans build backend concurrent. settings-tabs, notifications,
Onde et unified-mcp passés sur services de qualification, aucun modèle réel.

Vérifiés à 320/390/768/1440 : onglets/URL/clavier, brouillons Général et Notifications,
sauvegarde/rechargement, profil, versions/conflit/relecture et réponse perdue,
permission tardive annulée en quittant l’onglet, diagnostic et choix par défaut
sans modifier un fil, liens Session/Moteur (path et hash), accessibilité sans moteur,
déconnexion et rechargement sans formulaire privé. Dialog contextuel de la boîte
Notifications conservé ; mêmes contrôleurs et contrats. Aucun changement de
l’authentification serveur, des cookies, du stockage ou de l’API ; contrôles
origin/cookie/usage unique présents dans les tests backend existants.

Preuves : output/playwright/settings-tabs. Auto-revue :
reviews/2026-12-09-reglages-compacts.md. Contrat : specs/REGLAGES-COMPACTS.md.


## Correction du changement d’onglet — 9 décembre 2026

La navigation Réglages ne dépend plus de la relecture du profil. La panne simulée
503 reproduisait auparavant une URL modifiée avec Général encore affiché ; la
régression vérifie désormais Notifications / Système / Général et le formulaire
Notifications. Le diagnostic HTTPS initial fonctionnait en réseau normal.

check : 677 frontières ; format:check conforme ; build : 40 routes ; tests :
128 succès, 1 opt-in ignoré, aucun échec. Suites settings-tabs et notifications
passées, avec les quatre formats 320/390/768/1440. Aucun changement backend,
aucun appel modèle et aucune écriture de mission. La version HTTPS publiée est
contrôlée avec panne profil injectée après ouverture et mutations API bloquées.
Preuves : output/playwright/settings-switch et settings-switch-live.
Auto-revue : reviews/2026-12-09-correction-onglets-reglages.md.


## Renouvellement des modules frontend — 9 décembre 2026

Livré : URLs portant une empreinte commune pour l’entrée, les imports ESM statiques
et différés, et les CSS ; worker PDF aligné. Une simulation d’ancien gestionnaire
reproduit les onglets visibles mais inactifs, puis vérifie leur fonctionnement après
recharge et la version unique du graphe chargé. La cause exacte dans le navigateur
privé de l’utilisateur n’est pas confirmée.

check : 677 frontières ; format:check conforme ; build : 40 routes ; tests backend :
128 succès, 1 essai opt-in ignoré, aucun échec. Test de construction déterministe,
suites Réglages, notifications et PDF passantes, avec captures synthétiques aux
quatre formats. Les injections internes de tests reprennent la version de l’entrée.

Campagne UI étendue partielle : suites réussies répertoriées dans verification.json.
Arrêt sur remote-data, qui attend encore le titre historique « Conversation du
compte » dans l’aperçu. Même échec reproduit sur les assets de la release précédente
20261209T050931972268, dans un répertoire temporaire isolé. Aucune réussite globale
de test:ui revendiquée ; ce test ancien reste à réaligner dans un autre lot.

Publication HTTPS contrôlée avec session native : les trois onglets sélectionnés,
notifications chargées, souris 1440 px et toucher 390 px, graphe versionné conforme.
78 modules initiaux, aucun source map annoncé, assets identiques au build.
Aucun appel modèle ni écriture utilisateur dans cette vérification ; credential
éphémère révoqué à la fin. Aucun changement backend/API/stockage.

Preuves : output/playwright/settings-versions et settings-versions-live.
Contrat : specs/FRONTEND-VERSIONS-COHERENTES.md.
Auto-revue : reviews/2026-12-09-versions-frontend.md.


## Liens réels des sections Réglages — 9 décembre 2026

Livré : balises A avec href canonique, sans data-action ; sélection locale autonome
et navigation native de secours. Le clic est annulé seulement après sélection
visible, le routeur général ne bloque pas le secours. Les URLs gardent le contexte
de conversation, les modificateurs et le clavier restent utilisables.

check : 677 frontières ; format:check conforme ; build : 40 routes ; tests backend :
128 succès, 1 opt-in ignoré, aucun échec. Test de construction versionnée et suites
Réglages / notifications / desktop-routing passants. Pas de nouvelle campagne
complète test:ui revendiquée ; ses constats précédents restent documentés.

Vérifiés : href des trois liens, absence de recharge en sélection locale, requête
réelle de document sans gestionnaire de clics, puis après suppression du signal au
routeur ; Ctrl-clic dans une autre page avec conversation inchangée ; Entrée/Espace,
flèches/Home/End, brouillons, sauvegardes, conflits notifications, anciens favoris
et déconnexion. Captures synthétiques 320/390/768/1440 ; géométrie 320 relue.

Sur le domaine HTTPS publié : souris 1440 et toucher 390, trois sections sélectionnées,
liens réels et navigation native avec gestionnaires de clics neutralisés. 78 modules
initiaux, aucun source map annoncé, assets conformes au build. Aucun appel modèle
ni écriture utilisateur dans ces vérifications ; credential éphémère révoqué.
Aucun changement API/authentification/stockage. Le secours par rechargement ne
promet pas la conservation des brouillons seulement présents en mémoire.

Preuves : output/playwright/settings-links et settings-links-live.
Contrat : specs/LIENS-ONGLETS-REGLAGES.md.
Auto-revue : reviews/2026-12-09-liens-onglets-reglages.md.


## Sections Réglages : contrôleur direct et chemins — 9 décembre 2026

Livré : chemins dédiés aux sections de S079, priorité au chemin sur la query,
compatibilité des anciennes queries/hashes et chemins Session/Moteur. Le clic
appelle directement le contrôleur raccordé par main, sans événement Window.
Les vrais liens et le secours natif restent utilisables. Le secours conserve la
section même sans query string ; les brouillons locaux restent conservés dans le
parcours nominal, avec la limite déjà documentée du rechargement de secours.

check : 677 frontières ; format:check conforme ; build : 40 vues produit ; tests :
128 succès, 1 opt-in ignoré, aucun échec. Suites Réglages, notifications et navigation
desktop, ainsi que construction versionnée passantes. Pas de nouvelle réussite
globale de test:ui revendiquée.

La régression couvre contrôleur direct avec relais Window neutralisé, chemins
ouverts à froid puis rechargés deux fois, queries anciennes et contradictoires,
secours avec contrôleur inactif et sans gestionnaires, Ctrl-clic, conversation,
clavier, brouillons, sauvegardes, défauts de modèle et déconnexion. Captures aux
quatre formats conservées ; Notifications 320 px relue.

Vérification HTTPS native après publication : 9 clics par viewport sans requête de
document (18 au total), relais Window neutralisé, trois ouvertures à froid par
viewport et deux rechargements par section (12 au total), queries anciennes
canonisées et secours natif conservant la section. Souris 1440 px, toucher 390 px,
aucune erreur navigateur. 78 modules initiaux, assets conformes au build, aucune
référence de source map. Aucun appel modèle ni écriture utilisateur ; credential
éphémère révoqué. Aucun changement backend/API/stockage.

Preuves : output/playwright/settings-direct et settings-direct-live.
Contrat : specs/NAVIGATION-DIRECTE-SECTIONS-REGLAGES.md.
Auto-revue : reviews/2026-12-09-navigation-directe-reglages.md.

## Bibliothèque du compte — 9 décembre 2026

[Contrat](specs/BIBLIOTHEQUE-COMPTE-SKILLS-AGENTS.md),
[auto-revue](reviews/BIBLIOTHEQUE-COMPTE-SKILLS-AGENTS.md) et
[preuves](qualification/library/clean-restore.json). Service MCP HTTPS et restauration
complète depuis deux bases/homes temporaires, sans génération ; 34 contrôles SQL,
142 tests ordinaires (141 + un opt-in), navigateur aux quatre formats. Publié en HTTPS ; première sauvegarde propriétaire de 15 éléments acquittée,
chaque ressource vérifiée. Liste/aperçu réels et onglets contrôlés à 390/1440 px,
sans écriture de contenu et sans erreur JS. Credential navigateur éphémère révoqué.

## Wallets dans Nora — 9 décembre 2026

Correction de l’écran absent : nouvelle route du manifeste et entrée Ton espace,
service MCP géré du compte et quatre lectures publiques fermées. Check/types,
753 frontières, format et build41routes ; 145 tests (144 succès, 1 opt-in ignoré),
34 contrôles PostgreSQL sur base temporaire supprimée. UI Wallets aux quatre
formats sur nora-dev, MCP unifié et onglets Réglages passants, sans LLM ni écriture
métier. [Auto-revue](reviews/WALLETS-DANS-NORA.md). Sauvegarde privée chiffrée
vérifiée hors machine avant publication. Le constat HTTPS après déploiement reste
une preuve distincte des données interceptées du navigateur de test.

Publication Wallets vérifiée : passerelle/worker/statique/Caddy déployés et services
actifs, sans migration SQL ni remplacement de l'API. Une clé Wallets ordinaire a
été liée à l'installation et au compte existants vérifiés, sans changement des
cinq autres accès. Sauvegardes privées chiffrées avant/après vérifiées hors machine.
HTTPS réel aux quatre formats : 13 wallets, détails et sauvegarde, accès direct et
reload, aucune erreur JS/écriture métier/LLM ; session QA révoquée. Preuves
[HTTPS](qualification/wallets/browser-live.json) et
[sauvegarde](qualification/wallets/backup.json).

## Wallets compacts et actifs — 9 décembre

Liste regroupée nom/adresse/réseaux nommés, page /wallets/:wallet et actifs exacts
filtrables par réseau. Check/types753frontières/format/build42routes,145tests
(144 succès+1opt-in ignoré),34PostgreSQL temporaires ; UI remplie aux4formats,
adresse commune et montants >2^53, filtre et reload. MCP : lecteur RPC borné,
cache/propriétaire et contrôle chainId, pannes explicites,7tests de lecture et RLS
A/B ; lecture réelle sur Base réussie. Aucun appel LLM ni transaction.
[Contrat](specs/WALLETS-ACTIFS.md), [auto-revue](reviews/WALLETS-ACTIFS.md).

Publication et contrôle HTTPS réels terminés : treize wallets, actifs et montants
visibles, filtres et reload du détail, sauvegardes accessibles, aucune erreur
JavaScript ni écriture métier. Session QA révoquée. Preuves :
[UI contrôlée](qualification/wallets/assets-fixture.json),
[HTTPS réel](qualification/wallets/assets-live.json).

## Wallets visuels, USD et archivage individuel —9décembre

Publié et vérifié en HTTPS : cinq wallets actifs, huit archives réversibles, un
Solana et anciens Keepers conservés. Fonds XRP/XPR conservés et AIOZ en erreur
conservé ; zéro clé supprimée. Valeurs USD réelles DefiLlama, inconnues distinctes
du zéro et somme partielle ; quantités crypto exactes. UI quatre formats,
USD manquant/quantité>2^53/copie/filtres/reload/sauvegardes/archives passent.
145tests (144pass+1opt-in ignoré),34PG temporaires,753frontières/format/build42routes.
MCP :10tests RPC/prix,329frontières et RLS/rejeu/CAS/archivage sur base temporaire.
Preuves [fixture](qualification/wallets/usd-fixture.json),
[HTTPS](qualification/wallets/usd-live.json),
[nettoyage](qualification/wallets/cleanup-usd.json) ;
[auto-revue](reviews/WALLETS-VISUELS-USD.md).

## Création MCP et actifs non nuls —10décembre2026

Création EVM/Solana par MCP, sauvegarde chiffrée relue et contrôle de clé avant
succès ;10outils HTTPS, réseaux publics et paramètres inconnus refusés. Douze
tests RPC/prix/génération, SQL/HTTP/MCP/OpenBao isolés, reprise CAS et restaurations
natives des deux familles qualifiés. Huit wallets vides supprimés du stockage
local courant et catalogue, cinq clés conservées inchangées ; historiques
chiffrés conservés. App : tous actifs détectés non nuls, tous réseaux par défaut.
Types/format/build42routes/145tests (144pass+1opt-in ignoré) et UI4formats passent ;
[HTTPS](qualification/wallets/creation-nonzero-live.json),
[fixture](qualification/wallets/creation-nonzero-fixture.json),
[auto-revue](reviews/WALLETS-CREATION-NONVIDES.md). Aucun LLM réel, aucun transfert.

Wallets,10décembre après AIOZ : quatre noms vérifiés en HTTPS —Principal, Solana,
XRP, XPR Network—et zéro archivé. Principal conserve ses cinq réseaux.
AIOZ vérifié nul (EVM et Cosmos/staking) puis supprimé du stockage courant ;
les quatre autres clés/adresses sont inchangées et sauvegardes verified.
[Contrôle navigateur](qualification/wallets/renamed-live.json).

## Saisie privée — 10 décembre 2026

Types/770 frontières, format et build44routes passent.151tests applicatifs :
150succès,1suite PostgreSQL optionnelle ignorée ; les34contrôles PostgreSQL sont
ensuite exécutés dans leur conteneur temporaire dédié et réussissent.5tests
privés ciblés couvrent mémoire/expiration/restart, coffre/portée/références,
auth/origine/réauth, broker fil/projet/profil, inscription et réponse perdue.
Nouvelles assertions de restauration depuis des métadonnées locales vierges.
MCP : vrais PostgreSQL/OpenBao synthétiques, clés distinctes et restaurées même
compte, RLS/accès croisés/MCP ordinaire/rejeux/CAS/suppression interrompue ;
essai HTTPS chiffré synthétique supprimé.336frontières serveur et audit npm0.

Navigateur avec vrai gateway/domaine et coffre fixture :320/390/768/1440,
formulaires remplis/noms longs, mot de passe faux/correct, copier/éditer/supprimer,
reprise de suppression après réauth, aucun secret en stockage navigateur ni
métadonnées locales. Inspection visuelle mobile/desktop effectuée. HTTPS réel
sur les4formats : accès privé configuré, formulaire ouvert sans envoi,
no-store, aucun débordement/erreurJS/écriture métier. Sessions QA révoquées.
Gateway/worker/statique/Caddy publiés, horloge rétablie ; aucune migration de
l'API Nora, aucune modification du moteur/voix. Sauvegardes chiffrées avant/après
copiées et déchiffrées hors machine ; migrations/RLS présentes dans l'export SQL.
Pas de nouvelle restauration complète OpenBao/OS revendiquée, ni essai LLM réel,
ni installateur/CI. [Preuves](../output/qualification/private-values/checks.json),
[auto-revue](reviews/SAISIE-PRIVEE.md).

## Cohérence et archivage réversible — 10 décembre 2026

Types770frontières, format et build44routes passent.151tests backend :150succès
et1SQL optionnel ignoré ;35tests PostgreSQL exécutés séparément dans un conteneur
éphémère dédié, tous réussis. Le nouveau contrôle vérifie60conversations récentes,
archives anciennes/vides, pagination, désarchivage, corbeille, HTTP et isolation A/B.
CLI Playwright : archive/désarchive dans les réglages et liste, reload/deep-link,
nom long et réponse visible320/1440, erreur réseau/rejeu et aucune suppression
ni envoi de message. Cinq suites existantes (corbeille, onglets Réglages, tâches,
règles, webhooks) passent aux formats prévus par chacune. Source :44routes et
110liens statiques contrôlés, aucune destination absente. La matrice ne prétend
pas tester tous les parcours métiers des44routes en navigateur.

Publication API/gateway/statique, horloge rétablie et services actifs. HTTPS réel
Archives et menu Activité320/1440 vérifiés sans écriture utilisateur ; QA révoquée.
Compte et credential privé inchangés ; sauvegarde compte/configuration et dumpSQL
privés chiffrés copiés et déchiffrés hors machine. Pas de nouvelle restauration
complète revendiquée, migration ajoutée, installation, CI ou génération LLM.
[Preuves](../output/qualification/labels/), [auto-revue](reviews/COHERENCE-LIBELLES-ARCHIVES.md).

## Revue technique et design — 10 décembre 2026

Corrections ciblées : budget des valeurs temporaires à l’édition, listes de
conversations protégées contre les réponses d’un autre filtre/compte, création
Vault réconciliable après rollback et UUID des adaptateurs OpenBao cohérents.
Tests application :153,152réussis/1SQLoptionnel ignoré ; suite PostgreSQL séparée :
35réussis sur conteneur temporaire. Types/build/format/frontières contrôlés.
MCP :10packages contrôlés ; Library70contrôles, Vault/OpenBao et Wallets isolés,
12unités Wallets,21unités Billing/Search. Les intégrations externes non réexécutées
sont explicitement distinguées dans [l’auto-revue](reviews/TECHNIQUE-2026-12-10.md).
[Design/UX](reviews/DESIGN-UX-2026-12-10.md) : rapport de recommandations seulement,
aucun changement de styles ou de mise en page. Résultats navigateur consolidés,
limites et publication dans le rapport technique.

## Suites utiles de la revue —10 décembre2026

Rejeu d’édition Vault qualifié avec UUID d’opération, transmis par le formulaire
privé ; rollback SQL et acquittement perdu testés sur OpenBao réel isolé, sans
nouvelle version au rejeu. App153réussites/1optionnelSQLignoré,35SQLdédiés,UIprivée
quatreformats. Suites MCP SQL complétées : Memory128,Projects107,Conversations57 ;
portail121contrôlesHTTP/SQL et BFF, Mail3unités. Types/format/build/frontières passent.
Caches APT nettoyés sans toucher aux données :317Mo récupérés, risque disque98%
maintenu. Pas de refonte/factorisation/performance spéculative/design.
[Revue et limites](reviews/SUITES-TECHNIQUES-2026-12-10.md).

## Disque et Mail réels —10décembre2026

Mail :58contrôles PostgreSQL/OpenBao/IMAPS/SMTPS isolés, suites setup/import et3unités
passent. Trois comptes IMAP/SMTP réels et refresh Gmail réel vérifiés ; un seul
Nora→Nora envoyé/reçu via SDK MCP HTTPS, rejeu sans duplication. OCR local hors
réseau passé sur PNG et PDF scanné ; rendu OCR PDF corrigé quand l’option est active,
images MCP natives inchangées. Types/build/audit0/frontières336 et post-publication
passent. Pas de nouvelle matrice UI complète revendiquée.
Disque : archive chiffrée hors hôte de108images inutilisées,331blobs vérifiés et
restauration réelle d’un échantillon avant retrait ; données/conteneurs/volumes
conservés. Caches APT binaires désactivés sans couper les mises à jour de sécurité.
Environ1,6Gio libres/96% : extension20Go sous plafond1,50€/mois en attente d’accord.
[Revue et limites](reviews/DISQUE-MAIL-2026-12-10.md).

Complément : préflight Gmail réel a reproduit une adresse principale refusée lorsque
verificationStatus était absent. Correction basée sur isPrimary attesté par Google,
alias secondaires toujours validés ; unité rouge/verte et contrôle réel final passent,
sans envoi Gmail. OCR également passé hors réseau sur ARM64 de production sous
plafond mémoire/CPU, sans activation globale de l’OCR ni changement de configuration.

Le 10 décembre, après refus de l’extension, suppression expressément demandée des
observations nora-trader et du dossier sui-entretien-remunere sur nora-tests.
Collecteur arrêté/désactivé, usages contrôlés avant suppression : environ 16 Gio
récupérés, disque à 48,7 %, 17,5 Gio libres. Alerte de capacité résolue sans achat.
Preuve : output/qualification/disk-mail-2026-12-10/removal-approved.json.

WhatsApp, 10 décembre : MCP personnel existant raccordé au compte, dix outils
activés sur douze, secret référencé dans le coffre existant. Statut WORKING vérifié
par le worker/broker/HTTPS ; séparation read-only/workspace-write et autres
connexions préservées. Aucun message lu/envoyé ni nouvel appairage. Voir
[auto-revue](reviews/WHATSAPP-2026-12-10.md) et preuve dédiée.

WhatsApp dédié, 10 décembre : service indépendant publié sur nora-mcps (62a9c9d),
admin QR/statut/reconnexion et huit outils. Nouveau raccordement Nora préparé via
coffre privé, volontairement désactivé jusqu’au scan et à la vérification du
nouveau moteur. Ancien pont préservé ; pas de lecture/envoi réel sur le nouveau.
[État de la transition](reviews/WHATSAPP-DEDIE-2026-12-10.md).

## Continuer après coupure — 11 décembre 2026

Publié sur dev.natio.re : reprise de la même mission, checkpoint identifié par
mission/phase, récupération du tour et de la réponse native avant continuation.
Les nouvelles demandes utilisent les tentatives configurées sur l'installation.
Arrêt manuel, budgets fournisseur, contrôle des droits et blocage des écritures
externes réellement inconnues conservés. Anciens états repris individuellement,
sans migration ni conversion globale de l'historique.

Types/frontières817, format et build backend/web44routes passent.196tests backend :
195réussis et1SQL opt-in ignoré ;37contrôles PostgreSQL dédiés temporaires réussis.
Trois suites UI : reprise, délégation et récupération conversation ; quatre formats
320/390/768/1440 sans débordement dans la suite reprise. RPC simulé : réponse déjà
terminée, tour actif/notifications/polling, interruption, accusé perdu, ancien
checkpoint, autre mission/phase, historique illisible/manquant ; annulation,
lease expirée, checkpoint par mission, épuisement et action externe inconnue sur
PostgreSQL réel isolé. Aucun appel de modèle dans ces contrôles ordinaires.

Release continuation-20261211 : API/worker/gateway/engine et UI publiés avec porte
file/voix tenue, aucun travail actif lors de l'échange, quatre services actifs,
ancien déploiement conservé ; aucune migration ni modification du sandbox natif.
Parcours HTTPS réel mobile du fil Snake : bouton Reprendre, une seule bulle
utilisateur et même mission, tentative2 dans le même thread gpt-6.1-sol, plan et
permissions conservés ; génération réellement reprise et réponse terminée dans
la même mission (succeeded, tentative2), sans demande de vérification technique.
Le rapport du fil précise que le jeu est créé mais que le contrôle visuel et
la publication restent à faire (DNS absent, hébergement non identifié par le fil).
Le résultat du jeu et sa publication restent distincts de la preuve de reprise.
Pas de qualification réelle de tous les modèles/fournisseurs revendiquée.

[Auto-revue](reviews/CONTINUE-AFTER-INTERRUPTION-2026-12-11.md),
[contrat](specs/CONTINUE-AFTER-INTERRUPTION.md), preuves sous
output/qualification/continuation-2026-12-11 et qualification/ui/continuation.

## Accès Hetzner et OVH via Infrastructure V4 — 11 décembre 2026

Deux comptes existants revalidés réellement (active/healthy). Connexion du compte
Nora vers mcp.natio.re/infrastructure configurée avec l'accès MCP existant, sans
nouvelle saisie fournisseur ni session permanente OVH. 22outils sélectionnés,
13lectures sans écriture en lecture seule ; lectures réelles des comptes et du
catalogue Hetzner depuis le broker de l'app. Adam/Sacha : service Infrastructure
sélectionné explicitement ; quatre skills infrastructure du compte adaptés aux
contrats V4. Anciennes connexions Hetzner/OVH désactivées après preuve, credentials
conservés, autres services inchangés. Aucun achat ni mutation DNS/serveur.

Types817frontières/format/build44routes,197tests (196réussites/1optionnelSQL ignoré)
et37PostgreSQL dédiés passent ; suites équipe/connexions aux quatre formats.
Release infrastructure-v4-20261211 publiée sans migration avec ancienne version
conservée. Preuves output/qualification/infrastructure-v4-2026-12-11,
[auto-revue](reviews/INFRASTRUCTURE-V4-CONNECTION-2026-12-11.md) et
[contrat](specs/INFRASTRUCTURE-V4-CONNECTION.md).

## Correction du périmètre MCP — 11 décembre 2026

Le raccordement V4 décrit ci-dessus était une erreur de périmètre. Sur correction
explicite de Jérôme, connexion Infrastructure V4 supprimée du compte Nora mobile,
22 outils retirés du catalogue et reconnaissance particulière de ce service
supprimée du code. Adam/Sacha et quatre méthodes infrastructure restaurés depuis
la sauvegarde par API versionnées, sans écrasement de personnalités/réglages
courants ; les deux MCP dédiés mcps.natio.re/hetzner et /ovhcloud réactivés.
Autres services et credentials conservés. Les status réels via broker/SDK retournent
configured=false/version0 pour les deux fournisseurs : leur activation reste
EN ATTENTE de saisie dans le portail privé, aucun accès fournisseur revendiqué.
Aucun secret fournisseur transféré depuis V4 ni ressource créée/modifiée.

Correctif publié sous dedicated-infrastructure-20261211, quatre services actifs,
sans migration. Types817frontières/format/build44routes passent ;196tests backend
(195réussites/1SQL opt-in ignoré),37PostgreSQL dédiés ; suites UI équipe/connexions
aux quatre formats réussies. Premier passage équipe en échec sur bouton transitoire
de reprise de reçu, rejeu complet sans changement réussi : cause non établie,
instabilité documentée. Compte relu :14connexions préexistantes, tous grants,
credentials et indicateurs activés préservés, aucune connexion V4 résiduelle.
Preuves output/qualification/dedicated-infra-2026-12-11 et
[auto-revue](reviews/DEDICATED-INFRASTRUCTURE-2026-12-11.md).


## Plans durables sur plusieurs messages — 11 décembre 2026

Publié sous durable-work-20261211 : plans d'exécution par compte + projet (ou
conversation sans projet), UUID et CAS communs, versions SQL et snapshots des
contributions de chaque demande. Les bulles antérieures restent historiques ;
le suivi courant s'ouvre depuis la conversation. nora_plan_read retrouve les
plans puis nora_plan actualise un plan choisi, ajoute des tâches pending ou
annule avec motif ; amendement des critères avec remise à faire. La fin d'une
réponse ne clôt aucun plan. Les objectifs du MCP Projets restent distincts.
Les anciens journaux sont conservés sans fusion automatique ; une actualisation
par la même mission adopte explicitement sa dernière version.

Types818frontières, format et build44routes passent.198tests :197réussites,
1SQL opt-in ignoré ;38tests PostgreSQL dédiés réussis (37sous-tests et le parent).
Cas : deux messages, deux conversations du projet, ancien snapshot inchangé,
contributions ciblées, CAS concurrent, bail expiré, profils A/B, lecture d'un autre
objectif, nouvelle instance du dépôt et endpoints authentifiés. Trois suites UI
suivi/délégation/reprise, quatreformats sans débordement ; actualisation en erreur
conserve le dernier état. Test de nettoyage MCP corrigé après reproduction du
blocage préexistant sur la fermeture d'une requête volontairement interrompue ;
assertions métier conservées, aucune modification du serveur produit pour ce point.

Migration additive021, aucune mission en cours lors de la bascule avec porte
file/voix tenue ; API/worker/gateway/engine et statique publiés, anciennes releases
conservées. HTTPS réel : accès authentifié à la liste, dialog aux quatreformats,
version/hashes du build, aucune écriture métier ou erreur JS, session QA révoquée.
Backups SQL et état chiffrés hors machine avant/après, déchiffrement vérifié ;
pas de nouvelle restauration complète de production revendiquée. Aucun appel de
modèle réel : qualification technique, pas de certification de tous les modèles.

[Contrat](specs/DURABLE-WORK-PLANS.md),
[auto-revue](reviews/DURABLE-WORK-PLANS-2026-12-11.md), preuves sous
output/qualification/durable-work-2026-12-11 et qualification/ui/durable-work.


## Changement de modèle — Snake 3D, 12 décembre 2026

Cause réelle établie : fork natif OpenAI→OpenRouter, premier échec429 puis
rejet400 invalid_reasoning_replay sur reprise, masqués par ENGINE_FAILED.
Correctif publié model-switch-20261212 : changement de fournisseur OU modèle
reconstruit un fil depuis les échanges visibles ; même configuration conserve la
reprise native. Rejet chiffré : checkpoint recoveryPending, diagnostic lisible et
aucune génération automatiquement engagée. Modèle Muse Ember gratuit conservé.

203tests :202succès,1SQL optionnel ignoré ;38tests PostgreSQL dédiés ; types818
frontières, format et build44routes passent. Tests natifs simulés fournisseur et
modèle changé, configuration inchangée, refus sans source portable, rejet puis
reprise propre ; métadonnées429 camel/snake et code exact de raisonnement invalide.
UI reprise et sélection fournisseur passent. HTTPS réel du fil Snake aux quatre
formats : cause lisible, bouton Reprendre présent, modèle inchangé, hashes/build
vérifiés, zéro écriture métier ou erreur JS, session QA révoquée.

Intervention ciblée avec gardes SQL : ancienne tentative échouée diagnostiquée
HISTORY_INCOMPATIBLE et checkpoint courant marqué recoveryPending pour le prochain
Reprendre. Ancien thread et messages conservés, aucune demande lancée ni fichiers
modifiés. Publication API/worker/web/engine sous porte file/voix, quatre services
actifs, ancienne release conservée et pas de migration SQL. Backups SQL/état
chiffrés avant/après hors machine déchiffrés. Pas d'appel LLM réel, pas de test
live du quota gratuit ni de garantie sur sa disponibilité future.

[Contrat](specs/MODEL-SWITCH-HISTORY.md),
[auto-revue](reviews/MODEL-SWITCH-HISTORY-2026-12-12.md), preuves sous
output/qualification/model-switch-2026-12-12 et qualification/ui/model-switch.


## Entretien des moteurs Codex — 13 décembre 2026

Mécanisme partagé livré et déployé : contrôle npm stable toutes les6heures,
réessai d'activation différée toutes les minutes. Aucun travail n'est interrompu
pour forcer la bascule ; garde SQL jusqu'à santé/rollback, admission worker
suspendue seulement à zéro mission. Versions installées côte à côte, ancien
paquet conservé. Unités natives vérifiées et timers enabled/active sur les deux hôtes.

Nouvelle Nora : Codex0.177.4 réellement actif, catalogue neuf modèles dont
GPT-6.3 Astra. Worker PID3207214 conservé. Ancienne Nora : moteur0.167 conservé,
candidat0.177.4 qualifié, état pending_idle/active_work ; worker1232540 et
app-server1232539 conservés. Activation différée automatique, pas annoncée faite.

Contrôles finaux : check856frontières et JS, format, build44routes ;229tests
ordinaires :227réussites,2optionnels ignorés ;39tests PostgreSQL plus9tests de
maintenance réussis sur conteneur temporaire dédié supprimé. Tests de course de
claim classique, conflit garde voix, actif, rollback, perte de garde, reprise de
polling et durcissement d'adaptateur. Reprise synthétique native dans les deux
sens0.167↔0.177.4 sans appel modèle. Sandbox mobile14contrôles passés avec profil
AppArmor par binaire conservant le corps du profil natif ; sondes classiques
lecture seule/écriture autorisée réussies sous NoNewPrivileges. Aucun appel LLM.

Contrat docs/specs/ENGINE-UPDATES.md, exploitation docs/operations/ENGINE-UPDATES.md,
auto-revue docs/reviews/ENGINE-UPDATES-2026-12-13.md. Preuves sans credentials sous
output/qualification/engine-updates-2026-12-13. Pas de nouvelle qualification
bootstrap, de test de génération de tous les modèles ou d'arrêt électrique réel.

Ajustement de cadence du même lot : intervalle de24heures entre contrôles de
version réussis, installé sur les deux hôtes sans restart des moteurs/workers.
Les preuves précédentes décrivent l'état avant cet ajustement.

Contrôle suivant : l'ancienne Nora a terminé sa bascule différée ; Codex0.177.4
et santé catalogue9modèles/GPT-6.3 Astra constatés. Les deux moteurs sont donc
activés ; les états pending_idle ci-dessus restent les preuves du report initial.

## Revue et reprise · 13 décembre 2026

Voir [la réception et les mesures](reviews/RECEPTION-2026-12-13.md).
Les scénarios de navigateur se relancent via `npm run test:journeys` après
compilation, avec Chromium complet et son exécutable Playwright disponibles.
Chaque scénario crée ses données synthétiques. Le contrat de recherche utilise
un POST en lecture seule afin de garder les recherches hors des URL.
La qualification PostgreSQL utilise uniquement le conteneur temporaire de
`npm run test:postgres -- --no-build`. Le test de préparation du paquet moteur
sur préfixe vide reste distinct d’une installation complète sur machine vierge.
