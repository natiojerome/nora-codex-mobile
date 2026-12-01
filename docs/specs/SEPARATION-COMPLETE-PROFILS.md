# Séparation complète des profils — 1 décembre 2026

## Périmètre approuvé
Chaque compte possède ses accès MCP et LLM/ChatGPT, défaut modèle/fuseau, voix,
skills installés/activés, personnalité, prompts, préférences et conversations.
Plusieurs navigateurs/profils fonctionnent en même temps. Le profil de la requête
vient uniquement du cookie vérifié par la session serveur, jamais d'un champ client.
Les ports natifs reçoivent l'identité via le transport Unix privé et vérifient les
workspaces. Le profil initial conserve ses chemins, credentials et données.

## Plan et isolation
1. Portée par requête dans le gestionnaire de comptes ; connexion d'un compte connu
   après logout et changement de profil limité au navigateur concerné.
2. Broker natif multiplexé : CODEX_HOME, fichiers clés/profil, installations de skills,
   RPC et WebRTC privés. Identité Unix numérique distincte pour les nouveaux profils,
   répertoire home 0700, état broker root privé. Pas de copie des accès du propriétaire.
3. Worker choisit profil, home, UID/GID et clés d'après la session persistée ; aucune
   reprise d'un fil sur un autre compte. Synchronisation de tous les profils connus.
4. Prompts et préférences serveur versionnés ; cache navigateur par compte, import
   idempotent sans écraser un profil déjà configuré ; conflits visibles/relecture,
   mots de passe et clés exclus du document.
5. Tests deux comptes simultanés, anciens liens/cookies, SDK Unix/broker, filesystem,
   permissions natives, CAS, reprise et second navigateur ; zéro génération payante.
6. Revue, sauvegarde privée de la base/configuration, déploiement, contrôle HTTPS,
   GitHub et docs. Ne pas modifier les vraies connexions pour les essais.

## Contrats
Les quotas CPU/mémoire/concurrence, Docker, UFW, reverse proxy, binaire Codex et les
instructions socle constituent l'infrastructure commune. Aucun accès utilisateur
ni activation de skill n'est implicitement partagé. Les skills projet restent des
fichiers standards dans le workspace autorisé. Les clés restent privées au serveur.
Les brouillons de texte non envoyés restent par onglet/profil ; ce ne sont pas des
messages sauvegardés. Taille texte/animations peuvent être sauvegardées dans le
profil avec une application locale immédiate. Les archives locales deviennent des
préférences du profil, distinctes de la corbeille serveur.
Le budget de voix/exécution reste borné par la capacité matérielle du serveur.

La liste des profils est propre aux comptes déjà authentifiés dans ce navigateur,
pas un annuaire des utilisateurs du serveur. L'identité Unix des nouveaux profils
est numérique, persistée et réservée dans /etc/nora/engine/identities.json ; le broker
évite les UID/GID et plages subuid/subgid existants. Garder cette réservation lors
d'une restauration ; ne pas réattribuer ces identités à d'autres services.
L'import des anciens prompts fusionne les identifiants absents, préserve les valeurs
déjà serveur et garde des tombstones de suppression pour ne pas ressusciter des
prompts supprimés. Une copie locale de migration est conservée.

La reprise des anciens workspaces d'un profil secondaire réattribue son dossier,
les artefacts réservés et les fichiers de l'ancienne identité moteur uniquement.
Les UID/GID tiers (notamment les volumes de conteneurs) ne sont pas réattribués.
Les symlinks ne sont pas suivis pendant cette reprise.

Tous les caches sont indexés par UUID du compte, y compris le profil initial. Le
cache historique sans propriétaire est repris uniquement pour le compte reconnu
par la migration d'une installation existante. Une installation neuve ne s'attribue
jamais automatiquement ce cache ancien, même si elle reprend le même domaine.
