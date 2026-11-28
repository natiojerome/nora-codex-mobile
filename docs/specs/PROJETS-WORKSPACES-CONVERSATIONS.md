# Projets, workspaces et conversations — lot 2

## Contrat

Le MCP Projets reste la vérité métier ; la passerelle vérifie projects_overview avec
les credentials du propriétaire avant de créer un fil projet. Le navigateur fournit
seulement projectId, jamais un chemin, un nom de workspace ou un contexte à injecter.
Le broker local prépare un dossier dédié dont l’identifiant est SHA256(compte + projet),
sous la racine existante. Les données partagées ne sont ni migrées ni copiées intégralement.
Un AGENTS.md portable initial décrit le projet, son objectif au moment de la création
et le périmètre lecture seule. Il est conservé ensuite, jamais remplacé implicitement.
Un marqueur local vérifie l’identité compte/projet ; un répertoire inconnu ou un symlink
n’est pas adopté. Aucune importation, clonage ou association arbitraire à un dossier existant.

Conversation.project = {id, accountId, name} ou null, snapshot local durable.
Conversation.workspace et project sont immuables après création. Le titre et le modèle
restent propres au fil. Les anciennes conversations gardent leur workspace et project=null.
Migration additive, sauvegarde privée préalable au déploiement ; aucun écrasement des historiques.

PUT /ui/sessions/:id accepte {workspace:"demo"} (compatibilité globale) ou {projectId:UUID}.
La passerelle appelle le broker puis l’API privée avec workspace et project vérifiés.
Une répétition du même UUID/contexte retourne le fil existant ; autre contexte → CONFLICT.
GET /ui/sessions accepte projectId optionnel, pagination stable limitée au projet.
L’API privée conserve les mêmes contraintes ; un envoi dans un autre workspace est refusé.
Un envoi navigateur hors demo exige un fil existant ; sa politique reste read-only.
Le moteur utilise le répertoire lié pour ses lectures et la découverte de SKILL.md/AGENTS.md.

## Interface

Depuis une fiche projet : action compacte Nouvelle conversation et liste des fils de ce
projet avec pagination. Le composeur global d’une fiche ouvre également un fil de ce projet.
Le nom du projet est le sous-titre du fil ; le titre de conversation reste dominant.
Le contexte suit les pages liées, les brouillons, envois/reprises et rechargements.
Le composeur hors projet garde le comportement global ; aucun dernier projet implicite.
Pas de déplacement d’un ancien fil dans un projet dans ce lot.

## Erreurs et réception

MCP absent, indisponible ou projet non autorisé : erreur explicite, aucun fil/demo de secours.
Archives : pas de nouveau fil. Dossier absent ou identité non vérifiable : échec explicite.
Création de dossier atomique et idempotente, fichiers existants préservés ; aucune mutation
MCP ni génération LLM nécessaire pour préparer le lien. Les droits d’exécution restent
read-only et les profils de sécurité inchangés. Seul le broker reçoit l’accès d’écriture
à la racine pour préparer ces nouveaux répertoires ; le navigateur/API ne l’obtiennent pas.

Tests : création concurrente et reprise du dossier, refus symlink/identité étrangère,
AGENTS.md préservé, cookie/origine/propriétaire, données MCP non fiables, UUID immuable,
filtrage SQL et curseurs inter-projets, envoi/reprise dans le bon répertoire, refresh sans
stockage navigateur, brouillon et modèle conservés, petits écrans et desktop.
La lecture native sans génération vérifie le cwd et la découverte des instructions.
Les tests ne revendiquent pas l’obéissance d’un modèle aux instructions sans tour LLM.
