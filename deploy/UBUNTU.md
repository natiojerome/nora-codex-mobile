# Installer et exploiter le socle sur Ubuntu

## Préparation

Installer Git, Python3, AppArmor (commande apparmor_parser), Docker Engine et le plugin Compose selon la
[documentation officielle Docker Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
Le script du projet ne désinstalle ni ne reconfigure les autres services de l'hôte.
Il demande sudo pour créer les fichiers privés et gérer les conteneurs de cette installation.
Il charge uniquement le profil AppArmor `nora-harness-worker` dans
`/etc/apparmor.d/`, avec le profil seccomp associé au worker. Ces profils permettent
les namespaces de bubblewrap sans désactiver la sandbox Codex ni la politique
AppArmor générale. Voir [les profils et leur provenance](security/README.md).
La lecture et le refus des écritures/réseau sont vérifiés par le test d'installation.
Le lot est qualifié sur Linux x86_64 ; une installation ARM doit être qualifiée séparément.

Cloner le dépôt privé avec une authentification GitHub existante ou une deploy key
de lecture seule ; ne pas mettre de PAT dans la commande clone ou dans un fichier du dépôt.
Depuis le checkout, lancer `sudo bash scripts/install-ubuntu.sh`.

L'installateur génère `.env` (0600), `state/secrets/api-token` (0600), l'espace
Codex et `workspaces/demo`, construit l'image et démarre Compose avec les migrations.
Une nouvelle exécution conserve ces valeurs ; ne pas remplacer `.env` si la base
contient déjà des données. Les migrations appliquées sont contrôlées par checksum.

Il faut ensuite connecter Codex sur cette installation, sans copier implicitement
la session d'un autre harness :

```bash
sudo docker compose run --rm --no-deps worker codex login --device-auth
```

La connexion personnelle se fait sur la page officielle ouverte par le flux.
Le choix de modèle/fournisseur appartient au `config.toml` de cette installation,
dans `state/codex`. Il n'y a pas de bascule API payante ajoutée par Nora.
Les coûts et éventuelles reprises internes propres au fournisseur restent à suivre ;
maxAttempts limite les tentatives Nora, pas chaque requête HTTP du fournisseur.

## Première mission

L'exemple utilise l'abonnement ou fournisseur explicitement configuré. Écrire une
requête non sensible puis l'envoyer sans afficher le jeton API :

```bash
printf '%s' '{"workspace":"demo","prompt":"Décris les fichiers présents, sans rien modifier.","policy":"read-only","maxAttempts":1}' |
  sudo docker compose exec -T api node scripts/nora-request.mjs POST /v1/missions -
```

La réponse contient `id`, `sessionId` et `status`. Le client affiche aussi la clé
d'idempotence utilisée ; la conserver pour rejouer une requête dont la réponse
réseau a été perdue. Une nouvelle clé exprime une nouvelle demande.

```bash
sudo docker compose exec -T api node scripts/nora-request.mjs GET /v1/missions/UUID
sudo docker compose exec -T api node scripts/nora-request.mjs GET /v1/missions/UUID/events
sudo docker compose exec -T api node scripts/nora-request.mjs POST /v1/missions/UUID/cancel
```

Remplacer UUID par l'identifiant retourné. Pour continuer un même fil, soumettre
une mission avec le même sessionId et workspace. Les identifiants de session Nora
et les identifiants de thread Codex restent distincts.

Créer les autres workspaces sous le répertoire local `workspaces/` et en donner
l'accès à l'utilisateur d'exécution UID1000. Les sous-chemins et symlinks sortant
de cette racine sont refusés. Git et les fichiers restent utilisables en dehors de Nora.

## Configuration et exploitation

Dans `.env`, paramètres de base : NORA_API_PORT, NORA_CAPACITY, NORA_MAX_ATTEMPTS,
NORA_ALLOW_WORKSPACE_WRITE. Les limites mémoire/CPU des conteneurs sont aussi
configurables dans Compose. L'écriture est désactivée par défaut dans ce premier
socle ; son activation doit être explicite. Elle reste limitée au workspace,
sans accès réseau des commandes et sans validations interactives acceptées.

Modifier la capacité globale exige de réexécuter les migrations/configuration :
le rôle runtime ne peut pas élargir seul la capacité enregistrée en base.

```bash
sudo docker compose run --rm migrate
sudo docker compose up -d --wait
sudo docker compose ps
sudo docker compose logs --tail 50 api worker
sudo docker compose stop
```

Pour mettre à jour : conserver les données, récupérer le code puis relancer
l'installateur. Il faut sauvegarder la base et la configuration avant une future
migration destructive ; les migrations de ce lot sont additives.
Un changement de mot de passe `.env` n'est pas une rotation du mot de passe déjà
installé dans PostgreSQL. Les rotations exigent une procédure distincte.

Ne pas utiliser `docker compose down --volumes` sur une installation à conserver :
cela supprime son volume PostgreSQL. La base d'exécution est locale ; elle n'est
pas incluse dans les sauvegardes des services MCP distants. Le MCP de sauvegarde
du harness reste reporté conformément à la décision de cadrage.

L'API reste en loopback. Pour l'accès depuis un autre appareil, prévoir le futur
frontend et son authentification, ainsi qu'un accès HTTPS/VPN adapté ; ne pas
publier directement le port avec un jeton propriétaire partagé entre utilisateurs.

## Isolation et validation

Les conteneurs n'ont pas accès au socket Docker de l'hôte. Le superviseur worker
garde ses credentials SQL et lance Codex sous UID/GID1000 avec un environnement
minimal. Les droits supplémentaires du superviseur servent au lancement, à
l'arrêt et à la propriété des dossiers ; ils ne sont pas accordés au moteur.
Chaque installation vise un seul propriétaire. Une véritable exécution shell
multi-utilisateur requiert un autre niveau d'isolation, non livré ici.

Les images Node et PostgreSQL sont épinglées par digest, Codex par version et les
dépendances par lockfile. Les mettre à jour avec qualification, pas par remplacement
silencieux. Le test d'installation reconstruit une stack jetable avec volumes et
secrets synthétiques ; il n'efface aucune installation existante.
