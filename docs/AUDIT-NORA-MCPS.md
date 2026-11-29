# Nora MCPs — couverture du nouveau projet

Audit du 26 novembre 2026. Lecture seule sur le service existant ; aucune migration,
aucune connexion du nouveau client et aucune donnée utilisateur modifiée.

## Vérifications réalisées

- Lecture de README, AGENTS, STATUS, ARCHITECTURE, DECISIONS, OPERATIONS et des
  contrats/documentations Memory, Projects, Mail, Vault et Search de `/projects/nora-mcps`.
- Sources locales : commit `9c552ac`, arbre propre lors du contrôle.
- SSH sur `nora-mcps` : portail et cinq unités MCP actifs ; six healthchecks locaux
  répondent 200 avec `ok:true`.
- HTTPS : portail 200 ; les cinq chemins MCP répondent 401 sans clé.
  Cela vérifie disponibilité et refus sans authentification, pas toutes les opérations métier.
- Backup : timer actif, dernière exécution réussie. Archive chiffrée
  `nora-mcps-20261126T182141514633439Z.tar.age`, 7 733 394 octets ; copie hors machine
  du même nom et de même taille présente, service de copie en succès.
  L'égalité des contenus n'a pas été recalculée pendant cet audit.
- Des preuves antérieures de restauration isolée SQL/SCRAM/OpenBao existent dans
  `docs/qualification/` ; aucune restauration ni suite CRUD rejouée aujourd'hui.
- Les sources sont déployées sans dépôt Git exploitable au chemin distant testé :
  pas de SHA distant confirmé, ni comparaison complète des builds revendiquée.

## Existant réutilisable

| Service | Couverture constatée | Limite pertinente |
|---|---|---|
| Memory | Souvenirs personal/company/project, provenance, recherche textuelle, corrections, révisions, oubli et export | Pas de conversations, de recherche vectorielle ou de sélection du contexte par le serveur |
| Projects | Projets, goals/sous-goals, tâches, blocages, décisions et références ; échéances, critères/preuves, concurrence versionnée, archives, historique et export | Pas de scheduler, de fichiers hébergés ni d'exécution d'agents |
| Vault | Secrets chiffrés via OpenBao, métadonnées, versions, audit et suppression reprenable | Une lecture autorisée peut révéler la valeur au client/LLM ; pas un stockage générique de dossiers |
| Mail | Comptes, identités/signatures, dossiers, recherche, messages, brouillons, envoi et réconciliation ; pièces jointes binaires | Les fichiers servent au métier Mail, pas à sauvegarder un workspace |
| Search | Recherche web asynchrone, opérations durables, cache privé facultatif, annulation | Worker d'abonnement réservé au propriétaire ; pas une capacité de recherche déjà fournie à tous les utilisateurs |

Socle commun : comptes privés, clés par utilisateur/service/installation, révocation,
isolation SQL, portail, guides MCP et raccordement Heart par device flow.
L'isolation entre utilisateurs ne constitue pas une fonctionnalité de partage collaboratif.
Le raccordement du nouveau client Codex/mobile reste à qualifier ; celui de Heart
ne prouve pas sa compatibilité automatique avec tous les harness.

## Écarts prioritaires

### 1. Sauvegarde de fichiers et dossiers locaux

Aucun service générique correspondant trouvé. Ajouter un service indépendant
pour déposer, lister, vérifier et récupérer des snapshots privés par utilisateur,
installation et projet. Inclure un manifeste de chemins relatifs et empreintes,
des versions, une politique de rétention configurable et les ressources complètes
des skills : `SKILL.md`, scripts, références et assets.

La copie de travail reste locale sur l'hôte d'exécution. Le service ne devient
pas un synchroniseur implicite. Préparer la restauration, présenter les différences,
vérifier les contenus et préserver les modifications locales avant remplacement.
Les secrets restent dans le coffre et hors des archives de projet ordinaires.
Transfert binaire direct authentifié, sans faire passer les archives par le LLM.

### 2. Restauration ciblée par utilisateur

Les sauvegardes d'exploitation du serveur existent déjà ; ce n'est pas un nouveau
chantier de backup global. Il manque un parcours produit de restauration ciblée,
sans écraser les autres comptes : aperçu, choix de périmètre, conflits, restauration
et reçu vérifiable. Préserver les révocations et les suppressions intervenues depuis
le snapshot. Qualifier ce parcours avec deux utilisateurs.

Les exports MCP actuels sont utiles pour la portabilité mais ne remplacent pas
un snapshot cohérent avec historique et ressources. Projects documente que des
pages successives d'export peuvent observer des états différents.

### 3. Extensions du contrat Projects

Réutiliser cette autorité plutôt que créer un deuxième registre de projets.
Le contrat courant impose un projet à chaque tâche, expose une hiérarchie sous
goals mais pas un graphe de dépendances entre tâches, et conserve les décisions
avec `current/superseded`, sans cycle complet de demande d'approbation.

À concevoir selon nos besoins : tâches quotidiennes (éventuellement dans un projet
Quotidien), dépendances, liens aux livrables/exécutions/dépôts, décisions demandées,
accordées ou refusées avec portée et version. Des références externes existent
déjà ; ne pas dupliquer les informations qu'elles peuvent désigner correctement.

### 4. Recherche pour les autres utilisateurs

Le backend actuel ne partage pas le quota du propriétaire. Définir et qualifier
le choix de credentials ou de fournisseur, les budgets et l'équité par utilisateur
avant de proposer la recherche comme service mutualisé à tous les comptes.

### 5. Événements de changement et reconnexion

Les MCP métier sont principalement en requête/réponse ; Memory et Projects
explicitent l'absence d'abonnements. Pour déclencher un workflow après un changement
survenu hors du moteur, définir une livraison durable d'événements ou une lecture
incrémentale avec curseur, reprise et dédoublonnage. Le transport reste à choisir.
Les notifications push du téléphone relèvent de l'application et de son backend,
pas automatiquement de ces MCP.

## Décisions encore ouvertes

- Conversations : aucun service dédié existant. Si leur stockage partagé est retenu,
  définir messages, pièces jointes référencées, contexte de reprise et références
  de sessions moteur indépendantes. La décision historique de Heart les garde
  locales ; ne pas la modifier ou migrer ses données implicitement.
- État des runs : file générale, tentatives, verrous, reprises et budgets à persister
  dans l'orchestrateur Nora, indépendamment de Codex. La file du seul MCP Search
  n'est pas un ordonnanceur général à réutiliser par défaut.
- Routines et workflows : définitions portables et occurrences à concevoir côté
  orchestration ; une échéance de tâche Projects n'est pas une récurrence exécutable.
- GitHub : sauvegarde/versionnement des workspaces à réaliser côté moteur ou
  adaptateur Git. Aucun MCP GitHub générique livré dans ce projet. Les outils Natio
  V4 Source Control disponibles ailleurs ne sont pas un service `nora-mcps`.
- Configurations des moteurs, rôles d'agents, skills et Markdown : références de
  travail locales ; sauvegarde facultative via le futur service de snapshots.

## Ordre recommandé, non exécuté

1. Définir le contrat du service Fichiers/Sauvegardes et son parcours de restauration.
2. Définir les extensions strictement nécessaires à Projects.
3. Trancher la localisation des conversations et les contrats d'événements.
4. Qualifier l'authentification et les droits du nouveau client avec données QA.
5. Construire l'orchestration séparément des services de données.

Aucune création de service, dépense, installation ou migration n'est réalisée par cet audit.

## Mise à jour après construction — 26 novembre 2026

Le MCP Conversations est maintenant construit et déployé sur `/conversations`,
avec 14 outils et trois guides, fils/messages/résumés privés et reprise par baux.
57 contrôles PostgreSQL/SDK et 19 contrôles HTTPS passent, y compris redémarrage,
isolation et révocation. Le portail est refait dans le style QG studio :
17 vues et 106 contrôles HTTP/SQL vérifiés. Voir les documents actualisés dans
`/projects/nora-mcps/docs/CONVERSATIONS.md` et `STUDIO.md`.
L'audit ci-dessus décrit l'état avant construction. Le service de sauvegarde des
fichiers locaux et la restauration ciblée par utilisateur restent à réaliser.

## Raccordement Nora mobile — 28 novembre, mémoire

Inventaire authentifié sur nora-dev : Memory connecté, huit outils déclarés ;
Conversations non configuré pour cette installation. Les contrats nora-mcps sont
confirmés par le SDK du serveur actif, sans publier les credentials/contenus.
La nouvelle route /memoire utilise le service Memory existant. Recherche/détail,
source/contexte/confiance, création/édition/oubli et révisions sont raccordés.
Deux outils de lecture disponibles pour Nora après activation explicite ; pas
écriture modèle, export/import global ou copie SQL locale. Voir la spec
MEMOIRE-MCP. La continuité des messages en écriture reste à intégrer.

## Publication des conversations — 29 novembre 2026

Nora mobile utilise les contrats Conversations existants pour publier une copie
par fil après consentement : create, append, turn_start et turn_finish avec reçus
idempotents, sans modifier le serveur MCP. Compte installé encore sans clé de ce
service ; contrôle déployé : zéro activation et zéro job. Qualification SDK/SQL/UI
synthétique et HTTPS en lecture seule, pas de publication distante réelle annoncée.
Autoriser Conversations dans Connexions avant l’essai choisi. La reprise dans le
moteur depuis un autre harness et la synchronisation bidirectionnelle restent à
raccorder. Aucun fil ou credential antérieur migré implicitement.

## Connexions autorisées et écriture réelle — 29 novembre, soirée UTC

Le précédent manque d’autorisation est résolu. Inventaire authentifié : Projets13,
Conversations14, Mémoire8 et Coffre9 outils ; aucune valeur du Coffre lue. Création
réelle de copie par le worker, puis protocole complet contre le vrai MCP avec base
locale isolée, réponses perdues et baux expirés éprouvés. UI réelle de lecture des
messages et pause/reprise contrôlée. Données utilisateur existantes préservées ;
deux copies QA archivées. Voir qualification/shared-publication/summary.json et
la revue 2026-11-29-qualification-reelle. La reprise d’un autre harness dans le
moteur local n’est toujours pas une fonction livrée.
