# Auto-revue — projets, workspaces et conversations

## Périmètre et architecture

Lot 2 du plan, design Onde conservé. MCP = vérité projet, PostgreSQL = lien du fil,
workspace = fichiers locaux portables. Port ProjectWorkspaces, adaptateur filesystem et
client Unix distincts, assemblés dans app ; aucune dépendance de domaine au protocole MCP.
Snapshot de projet {id,accountId,name} local ; objectif initial dans AGENTS.md. Le snapshot
n’est pas une duplication de l’historique partagé ni une synchronisation des changements MCP.

## Points revus et corrections

- IDs compte/projet vérifiés côté passerelle, contexte retourné par le MCP validé ;
  aucun chemin ou snapshot libre fourni par le navigateur. Archives et accès refusés
  ne créent pas de fil personnel en secours.
- Dossier déterministe par compte/projet, préparation atomique et idempotente. Racine
  et fichiers non modifiables par groupe/autres ; symlinks, marqueur étranger et dossier
  non reconnu refusés. AGENTS.md existant préservé. Aucune adoption/import implicite.
- Broker seul autorisé à préparer les dossiers : ReadWritePaths limité à la racine
  des workspaces, CAP_CHOWN ajouté au broker pour affecter le groupe nora-engine.
  Dossiers root:engine 0750 et fichiers 0640 ; ni API ni moteur ne peuvent y écrire.
  Aucun changement du profil d’exécution/AppArmor/seccomp, UID moteur et read-only conservés.
- Qualification sur le serveur : umask 0077 du broker masquait la lecture groupe des
  nouveaux fichiers. Correction par chmod 0640 explicite sur les deux fichiers préparés,
  avec assertion de mode et contrôle réel API/moteur avant publication.
- Migration additive sessions.project et index ; anciens fils à null. Workspace/projet
  immuables par PUT et PATCH. Une première version de PATCH acceptait puis ignorait project :
  champ retiré et rejet HTTP testé. Titres/modèles restent modifiables indépendamment.
- Pagination filtrée côté SQL, curseur inter-projets refusé. Les envois navigateur hors
  demo exigent un fil existant, policy read-only ; le store contrôle le workspace lié.
- Composeur global d’une fiche → projet de la fiche ; ailleurs → espace personnel.
  Sous-titre projet sans afficher l’identifiant technique. Navigation/drafts et UUID conservés.
- UUID de création conservé après réponse inconnue ; nouvelles demandes répétées avec même
  UUID = même fil. Garde contre une navigation tardivement volée lors de la création et
  contre un changement de fil/brouillon pendant la lecture préalable à l’envoi.

## Vérifications et limites

Tests filesystem : huit créations concurrentes, instructions conservées, compte distinct,
symlink, marqueur étranger et dossier inconnu. HTTP via Unix : cookie/origine/propriétaire,
MCP étranger/inaccessible/archivé, absence de fallback et corps strict. PostgreSQL :
lien durable/immuable, modèles et titres, pagination, worker dans le bon répertoire.
Playwright : création d’issue inconnue, rechargement sans duplication, autre navigateur,
modèle propre au fil, brouillon, envoi/reprise idempotente, composeurs projet/personnel,
nom long et trois formats. Suites existantes rejouées après stabilisation du build.

Vrai Codex sans génération : création d’un thread éphémère dans le bon cwd et skill
local découvert dans ce projet uniquement ; AGENTS.md reste intact. Cette preuve ne
revendique pas l’obéissance d’un modèle aux instructions sans appel LLM.

Le premier AGENTS.md est conservé : renommer ou changer l’objectif MCP ne le réécrit pas.
Un dossier préparé peut subsister si la création SQL échoue : il est réutilisé au retry,
jamais supprimé automatiquement au risque d’effacer des fichiers utiles.
Auto-revue ; aucune revue indépendante revendiquée.

## Réception

30 tests backend réussis, 13 tests PostgreSQL isolés et neuf suites navigateur réussies.
Qualif native et qualif du broker réel réussies, y compris sous les droits du service.
Migration après sauvegarde privée et publication réussies. Contrôle du site réel en
lecture seule : section conversations et filtre projet, sessions existantes et Skills
préservés, aucun appel LLM, aucune mutation métier et session QA révoquée.
Captures 320/390 et capture réelle du projet relues.
