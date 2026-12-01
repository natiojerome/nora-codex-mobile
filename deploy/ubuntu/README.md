# Installation native Ubuntu

Cible qualifiée : Ubuntu24.04 x86_64. Nora/Node/Codex/Caddy natifs, PostgreSQL
Docker, API en loopback et navigateur via une passerelle distincte.

Depuis un checkout privé autorisé :

```bash
sudo env NORA_PUBLIC_ORIGIN=https://votre-domaine bash deploy/ubuntu/install-native.sh
```

Le domaine doit pointer vers la machine et les ports80/443 être disponibles.
L’installateur préserve une installation Node compatible, installe Docker/Compose,
Codex0.167.0 et Caddy si absents, construit le code sous le propriétaire du
checkout, applique les migrations et prépare les services. UFW préserve les
ports SSH configurés et celui de la connexion courante. Aucun reset UFW, volume
supprimé ou service tiers arrêté. Le compte Codex est distinct du superviseur.

Secrets dans `/etc/nora`, état Codex et sessions navigateur dans `/var/lib/nora`,
workspaces dans `/srv/nora/projects`. Ne pas les commiter. L’état SQL est un
volume Docker. Les migrations sont vérifiées par checksum. Une nouvelle
exécution préserve les identifiants et données. Les versions déployées sont
sous `/opt/nora/releases`, avec un lien `current` ; ne pas supprimer les données
pour changer de version. Le retour arrière de migrations n’est pas automatisé.

## Connexion du moteur

Une installation fraîche ne récupère pas la session Codex d’une autre machine.
Après connexion au compte MCP, choisir ChatGPT, OpenAI API ou OpenRouter dans
Nora, autoriser le fournisseur, choisir modèle/effort, puis nom et fuseau.
ChatGPT utilise le device flow officiel OpenAI ; aucun mot de passe fournisseur
n’est demandé par Nora. Les clés API sont vérifiées et conservées privées.
[Contrat, services et limites](../../docs/ENGINE-SETUP.md).

Le broker nora-engine-setup dispose d’un socket Unix privé, sans port TCP.
Les réglages persistés sont relus à chaque run. Un changement est refusé si
des demandes sont actives ; le lecteur et l’annulation restent disponibles.
Sur nora-dev, la configuration OpenRouter historique reste conservée jusqu’au
choix du propriétaire. Aucun compte ChatGPT n’est connecté implicitement.

## Accès à l’interface

L’application expose uniquement les parcours produit. La connexion au compte MCP
et une session privée sont nécessaires ; aucun catalogue de maquettes public.
L’opérateur émet un lien personnel, valable30 minutes et utilisable une seule fois :

```bash
sudo node scripts/issue-ui-access.mjs /etc/nora/owner-link-prive
```

Lire ce fichier en privé pour ouvrir le lien. Le fragment est consommé par le
navigateur puis retiré de l’adresse. Il prépare le premier rattachement au compte MCP ;
la connexion au propriétaire est ensuite obligatoire pour les missions. La session utilise un cookie Secure,
HttpOnly, SameSite=Strict, et peut être révoquée par déconnexion. Aucun jeton
API ne passe dans le navigateur. La session expire après7 jours. Cette version
permet plusieurs profils privés simultanés, après autorisation depuis un
profil déjà connecté. La récupération autonome des accès reste à développer. Ne pas publier le lien personnel dans un ticket ou un dépôt.

## Exploitation et limites

`bash deploy/ubuntu/doctor.sh` lit les dépendances. Les unités API/worker/web
sont générées avec le chemin Node réel et gérées par systemd. Le worker arrête
tout le groupe de processus à l’arrêt. Les observateurs MCP lecture sont
installés sur demande, pas activés en permanence sur la machine1Go.
Leur socket et leur groupe sont séparés ; UFW n’a d’accès d’écriture qu’à son
verrou temporaire, pas aux fichiers de règles. Les mutations restent à réaliser.

Les paramètres sont locaux : capacité initiale1, PostgreSQL192Mo, API/web128Mo
et worker512Mo. Ce sont des réglages pour le petit serveur, modifiables via
configuration Compose et drop-ins systemd, pas des plafonds produit. Les
sessions/API/configurations privées sont indépendantes des fichiers statiques.
La sandbox Codex a été testée en commande positive, refus d’écriture et de
réseau. Son profil AppArmor autorise les namespaces uniquement pour le binaire
natif épinglé ; aucune désactivation globale d’AppArmor.

La qualification de ce lot couvre l’installation par étapes puis la réexécution
du script sur nora-dev, une mission réelle, la reprise d’un fil et la persistance
après redémarrage. Un second test depuis une VM vierge n’a pas été réalisé.
La sauvegarde/restauration complète du harness reste reportée ; Git conserve
le code, pas la base ou les credentials.


Mises à jour de la passerelle seules : `deploy-gateway.py`, après build, sous
root. Release et lien web-current distincts ; redémarre seulement nora-web et
revient à la release précédente si sa santé échoue. L’état privé du compte et
les sessions ne sont pas copiés dans les releases. Une réinstallation native
met également à jour web-current. Voir [onboarding](../../docs/ONBOARDING.md).

## Mise à jour du runtime et dictée locale
Après construction et qualification, `sudo python3 deploy/ubuntu/deploy-runtime.py` applique les migrations additives et met à jour l’API. La passerelle est brièvement arrêtée, le worker doit être inactif, une sauvegarde PostgreSQL privée est produite. Un échec restaure le code API précédent sans supprimer les nouvelles colonnes. Déployer ensuite moteur et passerelle avec leurs scripts dédiés, puis le web. Ne pas lancer une migration destructive avec ce script.

Le micro produit utilise désormais le backend vocal natif Codex 0.167.0 via WebRTC
(AVAS v3), avec la connexion ChatGPT existante. Le broker privé négocie le SDP ;
l’audio circule entre navigateur et Codex. Pas de paquet vocal, modèle Whisper ou
clé API séparée à installer pour ce parcours. La saisie reste un brouillon avant
envoi. Les tours internes de voix sont contenus dans une réservation de la file,
un cwd temporaire privé et un profil interdisant les fichiers des projets/outils.
Plafond mémoire du broker : 256 Mo. Source et réception :
[VOIX-NATIVE-CODEX](../../docs/specs/VOIX-NATIVE-CODEX.md).

L’ancien service Unix `nora-voice` est désactivé sur dev et ne sert plus le bouton
micro. Les scripts `install-voice-assets.sh` / `deploy-voice.py` restent optionnels
pour diagnostic/rollback ; les exécuter ne rebranche pas l’interface. Ils utilisent
Whisper small Q5_1 (181 Mio), SHA-256 vérifié, limite 30 s/concurrence 1, plafond
640 Mo et CPU 80 %. La compilation complète sur une installation vierge reste à
qualifier.

Les nouveaux fils peuvent disposer de deux outils Projets MCP en lecture, activés dans Connexions. Le paramètre est privé dans `NORA_WEB_STATE/mcp-policy.json`. Les secrets MCP ne sont jamais exposés au processus Codex. Les outils dynamiques constituent une extension expérimentale du protocole Codex 0.167.0, explicitement vérifiée lors de la qualification native.

### Modes d’exécution dans Nora
Le mode global et les surcharges de conversation sont conservés dans PostgreSQL
(migration additive 007). Le défaut reste `read-only`. Les choix `workspace-write`
et `yolo` ne sont proposés comme disponibles que si l’opérateur a autorisé
`NORA_ALLOW_WORKSPACE_WRITE=true` pour l’API et le worker. Cette disponibilité
n’active aucun mode à elle seule : l’utilisateur choisit ensuite dans Nora.
YOLO utilise le même contrôle Codex pour ChatGPT/OpenAI API/OpenRouter, avec UID
non-root, protections Ubuntu et credentials du moteur toujours inaccessibles aux
commandes. Un incident aux effets inconnus exige une vérification puis une clôture
explicite ; aucune reprise automatique avec écriture.

## Sauvegarde automatique des conversations
La migration 008 et les nouveaux modules activent la sauvegarde de tous les fils
lorsque Conversations est connecté. Après build et qualification, utiliser les
déploiements runtime/gateway/worker/web : deploy-worker.py ne remplace pas les
brokers moteur/voix. Le déploiement runtime crée une sauvegarde SQL privée ; les
opérations MCP déjà reçues ne sont pas annulées par un rollback local.
Vérification réelle sans nouvelle écriture ni LLM : scripts/qualify-automatic-sync.py,
à exécuter en opérateur root. Il compare tous les messages locaux aux fils MCP
liés et ne publie ni credentials ni contenu dans son rapport.

\nLes personnalités utilisent /var/lib/nora/personas, privé et possédé par nora-api,
avec un chemin d'écriture explicite dans l'unité protégée. L'installateur initial
et le déploiement runtime emploient la même vérification ; un répertoire existant
étranger ou trop permissif est refusé sans en adopter les données.
Voir [bilan actuel](../../docs/BILAN-2026-12-01.md). Les consignes générées des nouveaux
workspaces respectent le mode effectif ; les anciens AGENTS.md ne sont pas réécrits.
