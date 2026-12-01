# État vérifiable de l’implémentation

État actif : [plan d’intégration](../PLAN-INTEGRATION.md), révisé le28novembre2026.
Les compléments datés ci-dessous conservent l’historique sans remplacer cette référence.

## Disponible et qualifié sur nora-dev

- API propriétaire, file PostgreSQL, workers, adaptateur Codex, annulation,
  reprises et réconciliation. Les identifiants métier restent indépendants du moteur.
- Installation native Ubuntu : Node/Codex/Caddy, Docker pour PostgreSQL, services
  API/worker/passerelle, permissions et groupes séparés, sandbox Codex conservée.
- Mission réelle gratuite, lecture par outil, reprise du contexte dans un autre
  processus et résultats conservés après redémarrage des services.
- Quatre workspaces npm : admin-core, firewall, reverse-proxy et web.
- Deux MCP stdio indépendants, observation et aperçus non exécutables. Leurs
  observateurs ont été testés sous systemd puis arrêtés pour économiser la mémoire.
- UFW : règles actives/configurées, accès temporaire au seul verrou UFW.
- Caddy : domaines de la configuration disque, sans exposer sa configuration brute.
- UI Onde publiée : 36 routes produit, mobile/desktop, URLs lisibles, avatars transparents et navigation réelle. Les maquettes ne sont pas des fallbacks.
- Manifeste produit unique ; tests des destinations, images et bulles avec contenu sur petit écran. Voir ../specs/UI-OPERATIONNELLE.md et ../../design/station-claire/IMPLEMENTATION-WEB.md.
- Sessions privées côté serveur ; aucun jeton API dans le navigateur.
- Onboarding : création/connexion au compte MCP dans Nora, sans onglet externe, client Nora distinct,
  propriétaire unique, accès Mémoire/Projets/Coffre privés enregistrés. Leur
  utilisation Mémoire/Coffre dans le moteur reste à raccorder. Deux outils Projets en lecture sont activables pour les nouveaux fils. Voir ../ONBOARDING.md.

- Configuration initiale du moteur : ChatGPT, OpenAI API et OpenRouter visibles,
  autorisation native ChatGPT par code, clés API privées, catalogue réel, modèle,
  effort, nom et fuseau persistés. Le worker recharge le choix à chaque run.
  Les nouvelles demandes sont bloquées tant que la configuration est incomplète.
  La connexion personnelle ChatGPT a été validée ensuite ; aucun
  appel de génération n’est effectué pendant cette configuration. Voir ../ENGINE-SETUP.md.

- Projets MCP raccordés : liste/recherche/filtre, fiche, prochaine action,
  critères/preuves, édition, objectifs, tâches, blocages et décisions. Versions
  imposées et créations rejouables sans doublon. Connexions : découverte réelle
  et autorisation Conversations dans Nora, sans rotation des trois autres accès.
  Lecture de l’historique partagé après consentement ; nouveaux échanges locaux.
- Fournisseur ChatGPT personnel connecté : réponse réelle gpt-6.1-sol/medium
  qualifiée via la file. Correction du premier message avec UUID local temporaire.
  Voir ../PROJECTS-DATA.md pour preuves et limites.

- Conversations durables dès la création : index incluant les fils sans message, titre/modèle persistés, URL canonique et reprise depuis le QG/rechargement/second navigateur. Historique filtré et snapshot fournisseur/modèle/effort dans chaque demande. Modèles différents dans deux fils, changement de modèle natif et de fournisseur avec historique conservé. Le défaut d’installation reste indépendant.
- Catalogue réel avec recherche, tarifs entrée/sortie, gratuit distinct de l’abonnement, filtres outils et tris prix/contexte. Clé API OpenAI indépendante de l’OAuth ChatGPT.
- Rendu DOM progressif : focus, brouillon et scroll conservés ; réponse pendant la saisie, indicateurs réseau, erreurs/toasts et menu mobile regroupé.
- Dictée locale via MediaRecorder → passerelle → Whisper.cpp, service Unix isolé sans identifiants, 30 s maximum, concurrence 1. Lecture vocale navigateur interrompable. Essai complet sur le site déployé avec microphone synthétique et transcription réelle, sans envoi automatique.
- Connexions MCP : découverte Projets/Mémoire/Coffre/Conversations et outils affichés ; activation persistée de deux outils Projets en lecture. Appel réellement effectué par Codex vers le serveur MCP, sans exposition des clés.

- Skills natifs : découverte et activation/désactivation via Codex, versions/conflits,
  contrôles de chemins, UI /skills et configuration persistante ; qualification native
  dans un HOME temporaire, sans génération, et tests HTTP/UI. Création/import local désormais qualifié dans le lot 3 ci-dessous ;
  exécution des dépendances et choix automatique restent à qualifier.

## À implémenter ou qualifier

- Mutations et rollback des MCP UFW/Caddy, plans persistants, audit durable et
  inventaire complet d’exposition Docker. Les aperçus actuels ne sont ni des
  autorisations ni des opérations persistées : executable reste false.
- Dialogue vocal continu/full duplex, validation humaine sur le téléphone réel, notifications, comptes multiples et récupération autonome d’accès.
- Association projets MCP/workspaces et synchronisation des nouvelles conversations
  avec les baux distants ; outils Mémoire/Coffre et utilisation par le LLM.
- Automatisations horaires/événements, exécuteurs déterministes, délégation et
  routage de modèles/budgets avancés.
- Installation complète depuis une seconde VM vierge : ce lot qualifie
  l’installation par étapes puis sa réexécution sur le serveur dédié.
- Les concepts futurs restent dans les sources de design ; aucune route produit ne les affiche en secours.
- Synchronisation serveur des Prompts/préférences/archives et télémétrie contexte et quotas. Les tokens et le modèle réellement utilisés sont maintenant remontés dans les conversations.

Le refus des MCP natifs dans l’adaptateur Codex reste en place tant que leurs
effets et quotas ne sont pas intégrés. Les deux MCP lecture sont utilisables
indépendamment via un client MCP local autorisé. Le service de sauvegarde du
harness reste reporté ; Git conserve uniquement le code et les preuves non secrètes.

Preuves récentes : qualification/native et qualification/ui. Les rapports
foundation/admin conservent l’historique des lots précédents, pas un état courant
implicite de toutes les fonctionnalités.

Mise à jour continuité : ../CONVERSATIONS.md et ../specs/CONTINUITE-ET-OVERLAYS.md. Les actions d’édition et de connexion s’ouvrent en overlays ; les fournisseurs, le défaut et le choix propre au fil sont séparés. L’essai réel `qualification/ui/continuity/live.json` utilise deux véritables demandes et un second navigateur, au-delà des captures et des tests isolés.

Compatibilité des anciens checkpoints : restauration bornée des échanges dans un thread natif neuf protégé, sans changer le fil Nora. Marqueur de reprise durable et qualification réelle dans qualification/native/legacy-continuity.json.


## Menu et structure visuelle — 27 novembre, 21:27 UTC

Menu modal compact sur toutes les vues, logo à gauche/menu à droite, titre
séparé. Grille d’espacement commune et distinction titres/cartes/actions ;
filtres Projets compacts pour conserver une première carte visible à 320×568.
Ancien S006 conservé comme accès compatible à l’overlay, sans nouvelle session.
Spécification, auto-revue, six suites UI et vérification déployée sans écriture :
`qualification/ui/menu-layout/live.json`. Les conversations et permissions du
moteur n’ont pas été modifiées dans ce lot.


## Navigation, FAB et renommage — 27 novembre, 21:43 UTC

Dernière révision publiée : surfaces plus droites, menu sans tuiles ni CTA géant,
barre QG/Conversations/Projets et créations en FAB contextuels. Renommage depuis
le stylo du titre, overlay prérempli, sauvegarde serveur et retour correct au fil.
Tests d’échec/reprise, reload et second navigateur qualifiés ; vérification réelle
sur le fil synthétique avec restauration du titre, aucun appel modèle. Specs,
auto-revue et preuves dans docs et qualification/ui/fab-navigation.

## Lot 2 — projets, workspaces et conversations

Le contexte projet est désormais persisté dans les conversations. La passerelle vérifie
l’accès MCP avant préparation du workspace ; le broker crée un dossier dédié et un
AGENTS.md initial sans adopter un dossier existant non reconnu. Les fils du projet sont
listés sur sa fiche et leur projet devient le sous-titre de conversation. Les envois et
reprises utilisent le workspace enregistré, les anciens fils restent inchangés.
Contrat : ../specs/PROJETS-WORKSPACES-CONVERSATIONS.md.

Limites : aucun clonage/import de fichiers ou déplacement d’ancien fil, pas de nouveau
droit d’écriture du modèle. AGENTS.md est un instantané initial, non synchronisé avec
les éditions MCP. Les rôles agents restent à décider. La création/import de skills est livrée dans le lot 3.

## Lot 3 — création/import de skills

Créer un SKILL.md ou importer des fichiers/dossier local depuis Skills, avec aperçu et
portée installation/projet, est raccordé au broker natif. Validation YAML, noms et chemins,
manifest borné, conservation des bytes et refus d’écrasement. Ressources non exécutées.
L’opération d’installation est idempotente ; reprise d’une réponse incertaine avec le même ID.
Qualification réelle de la découverte et des permissions, puis UI déployée, réussies.
Personnalités livrées dans la tranche suivante ; auteur automatique de skills par le modèle et exécution qualifiée de leurs
dépendances restent distincts de ce lot. Spécification : ../specs/CREATION-IMPORT-SKILLS.md.

## Personnalités et préférences effectives

Profil Markdown versionné par installation/projet/conversation, modes héritage/socle/custom,
préférences de réponse par champ, CAS et export. Source privée de l’API, snapshot complet
socle/personnalité figé dans chaque nouvelle mission après idempotence ; texte retiré des
réponses publiques de missions, version tracée dans les événements. Nouveau thread natif
avec historique métier restauré quand les instructions changent, sans changer le fil Nora.
Les profils existants AGENTS.md/skills et les permissions restent distincts et inchangés.
Pas de bibliothèque de profils partagés ni de synchronisation MCP dans ce lot.


## Profils complets — décembre 2026

Contrat : [séparation complète](../specs/SEPARATION-COMPLETE-PROFILS.md).
Le gateway résout le profil par session navigateur et transmet une identité
contrôlée aux API et au broker Unix. Il n'existe plus de sélection globale
du compte actif. Les anciennes sessions du profil initial restent valides.

Chaque nouveau profil dispose d'un CODEX_HOME privé sous
/var/lib/nora/engine-profiles/<uuid>/codex, d'un UID/GID numérique réservé et
d'une configuration sous /etc/nora/engine/profiles/<uuid>. Le profil initial
garde ses chemins historiques. Le worker choisit ce layout depuis le propriétaire
persisté de la conversation. Les credentials ne sont jamais clonés.

Prompts et préférences passent par /v1/preferences et des opérations identifiées,
sous RLS PostgreSQL. Révisions par prompt, reçus durables et tombstones permettent
la reprise sans écrasement silencieux. Le cache navigateur reste indexé par compte ;
une migration identifie l'unique propriétaire autorisé du cache historique.
Ces préférences suivent les appareils reliés à cette installation Nora.
