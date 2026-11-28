# Personnalités Nora et préférences effectives

## Source et portée

Plan d’intégration, tranche distincte après les skills. Nora reste l’interlocutrice ;
aucun rôle n’est attribué aux 12 agents. Les permissions et outils restent imposés par
le code. Ce lot configure les réponses ; les préférences visuelles de l’appareil restent
séparées. Aucun routage/budget modèle, voix ou outil nouveau dans ce lot.

Chaque portée possède un profil Markdown autonome avec frontmatter YAML versionné :
mode inherit/base/custom, name, language (auto/fr/en), tone (neutral/direct/warm),
verbosity (balanced/concise/detailed). Champs de préférence absents = héritage.
Corps Markdown = instructions de style pour custom (12 000 caractères maximum).
Base rétablit la personnalité du socle Nora ; inherit conserve le profil parent.
Les préférences sont héritées champ par champ, indépendamment du profil de style.
Ce format Nora documenté n’est pas présenté comme un standard natif Codex ; son corps
Markdown est réutilisable par d’autres harness, sans réécrire les instructions AGENTS.md.

Fichiers locaux privés : installation.md, projects/<workspace>.md et conversations/<id>.md.
Le nom du projet/workspace et du fil sont résolus côté serveur depuis une conversation
persistante ; aucun chemin ou workspace libre fourni par le navigateur. Projet disponible
uniquement pour un fil lié à un projet. Un profil par portée, éditable et exportable ;
bibliothèque de profils partagés et synchronisation MCP hors lot.

## Héritage et persistance

Socle immuable du harness puis installation → projet → conversation. Aucun profil n’écrase
AGENTS.md, SKILL.md ou le socle. Sans configuration, instructions existantes inchangées.
Retour à l’héritage = document vide de surcharges, pas de déplacement/suppression de fichier.
CAS par révision opaque (contenu et métadonnées), écriture atomique 0600, dossier 0700,
symlinks et permissions faibles refusés. Erreur d’accès/lecture ne vaut jamais configuration
vide. Conflit conservant la saisie, relecture manuelle après issue inconnue, pas de rejeu auto.

API privée puis BFF propriétaire : GET /personas?sessionId optionnel ;
POST /personas avec sessionId optionnel, scope, expectedRevision et document typé complet.
Retour : couches et leurs versions, profil/préférences effectifs et provenance.
Édition en overlay, avec Hériter / Socle Nora / Personnaliser, choix compacts et aperçu.
Route /reglages/personnalite avec contexte conversation, lien depuis réglages et options du fil.
Export Markdown téléchargé sans mutation. Les erreurs restent dans l’overlay.

## Runs et moteur

Une nouvelle mission fige la version effective ET le socle dans un snapshot serveur,
après vérification du reçu d’idempotence et sous verrou de session. Une réponse perdue ou
une tentative rejouée réutilise le même snapshot, même si les préférences ont changé.
Le navigateur ne peut fournir un snapshot. Migration additive ; anciens runs non réécrits.
L’API publique du navigateur ne renvoie que métadonnées/préférences/versions du snapshot,
sans répéter les instructions dans chaque message/historique. Le worker reçoit le snapshot
complet et le transmet par developerInstructions au moteur. Version tracée dans les événements.

Si les instructions effectives diffèrent du checkpoint, le worker ouvre un nouveau thread
natif et restaure l’historique métier borné existant. L’identité du fil Nora reste inchangée.
Pas de mélange silencieux de vieilles instructions développeur. Les anciens messages restent
visibles ; une personnalité n’efface pas leurs influences possibles. Si la restauration n’est
pas disponible, refuser explicitement la reprise avec de nouvelles instructions.
Référence protocole : https://learn.chatgpt.com/docs/app-server consultée le 28 novembre 2026.

## Réception

Héritage/base/custom et préférences par champ, isolation projet/fil, export, CAS/permissions/
symlinks et erreurs. PostgreSQL isolé : snapshots après idempotence, tentatives inchangées,
configuration modifiée entre deux messages et aucune réécriture des anciens runs.
RPC : instructions exactes, révision checkpoint et restauration si modification ; protections
et fournisseurs inchangés. Qualification native sans génération : schéma installé et thread
acceptant les instructions ; aucune promesse d’obéissance modèle sans essai LLM budgété.
UI : overlay, saisie conservée, changement de portée, refresh/navigateur vierge, mobile/desktop.
Déploiement après sauvegarde privée, QA du site sans modifier les préférences utilisateur.
