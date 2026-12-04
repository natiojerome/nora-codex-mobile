# Installation native Ubuntu

## Commande unique

    curl -fsSL https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | sudo bash

Cible : Ubuntu22.04 et versions suivantes avec dépôts actifs, amd64/arm64.
La commande nécessite curl et sudo/root ; le bootstrap installe Python3, Node24
épinglé, Git, Docker/Compose, Codex0.167.0, Caddy>=2.11, UFW et le reste des
dépendances. Un Node existant incompatible est conservé et l’installation s’arrête avec un
diagnostic. Le Codex épinglé de Nora est installé dans /opt/nora/codex-cli,
indépendamment du Codex global qui reste intact. Ne pas présenter un contournement de sandbox comme
une compatibilité Ubuntu. Les preuves exactes sont dans docs/QUALIFICATION.md.

Sur une image Ubuntu minimale sans curl, cette variante installe aussi l’outil de téléchargement en une commande :

    sudo bash -c 'set -euo pipefail; apt-get update -qq; apt-get install -y ca-certificates curl; curl -fsSL --proto "=https" https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | bash'

Aucun domaine requis. L’IP publique est détectée depuis SSH, la route locale,
puis un service IP HTTPS en secours. Une origine explicite est prioritaire :

    curl -fsSL https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | sudo env NORA_PUBLIC_ORIGIN=https://IP-publique bash

Un certificat public IP Let’s Encrypt shortlived est demandé et son renouvellement
est géré par Caddy. Les ports80/443 doivent être joignables depuis Internet.
Pas de fallback HTTP ni de cookie moins sûr ; HTTPS doit être confirmé avant
d’annoncer Nora prête. Un serveur derrière NAT doit rediriger80/443 vers Nora.

## Sources et accès GitHub

Le bootstrap et son helper générique sont publics, sans secret. Le helper est
vérifié par SHA256 avant exécution. Le code est téléchargé depuis GitHub, après
résolution de la révision en SHA via Git, puis codeload direct pour le dépôt
public (sans dépendre du quota REST partagé). L’archive est bornée, sans chemins traversants
ni liens, et terminée avant exécution. Les images historiques et preuves ne sont
pas nécessaires sur le serveur : export-ignore les écarte de l’archive GitHub,
et l’extraction applique aussi ses propres exclusions.

Le dépôt Nora est public : aucune clé ni connexion GitHub n’est nécessaire.
Le script canonique est install.sh à la racine, son helper dans
deploy/ubuntu/bootstrap.py. Les deux sont téléchargés depuis GitHub, sans
dépendance à dev.natio.re ; le helper est vérifié avec le SHA256 épinglé dans
install.sh. Un changement du helper doit actualiser cette empreinte ; le build
et les tests refusent une empreinte périmée. L’ancienne entrée
deploy/ubuntu/bootstrap.sh redirige vers le script racine dans un checkout.

Pour un fork privé seulement, un accès GitHub Contents:read peut être fourni
par fichier privé ou saisi masqué. Ne jamais placer la clé dans l’URL ou les arguments :

    curl -fsSL https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | sudo env NORA_GITHUB_TOKEN_FILE=/chemin/prive/github-token bash

Ce fichier doit être privé0600, appartenir à root ou à l’utilisateur sudo.
La clé ne reste qu’en mémoire du bootstrap et ne passe pas aux processus enfants.
NORA_VERSION permet de sélectionner une révision compatible ; NORA_GITHUB_REPO
permet un fork autorisé. Aucune visibilité GitHub n’est modifiée implicitement.

## Services et état

API, worker, passerelle web, broker privé moteur/voix et horloge des automatisations
sont installés sous systemd. Caddy publie les assets et la passerelle ; API et
PostgreSQL restent locaux. La dictée est native Codex ; Whisper reste une option
distincte, sans téléchargement inutile de modèle audio.

La construction utilise nora-build avec un environnement limité. Les scripts de
contrôle restent root-owned ; les processus de commandes Codex utilisent
nora-engine et les permissions choisies. Sur les noyaux imposant la médiation
userns AppArmor, un grant limité au binaire Codex épinglé est installé ; aucun
sysctl hôte n’est relâché. Le Bubblewrap embarqué dans ce Codex épinglé est
exposé dans le PATH privé de Nora : la version système0.6 d’Ubuntu22 reste
intacte. Lecture, refus d’écriture/réseau, caches privés et
configurations natives sont qualifiés sans appel de génération avant succès.

Sources : /opt/nora/source-releases ; releases : /opt/nora/releases et liens
current/api-current/worker-current/web-current/engine-current.
Credentials/configuration : /etc/nora. État privé : /var/lib/nora.
Projets : /srv/nora/projects. PostgreSQL : volume Docker durable.
Journal privé de l’installation : /var/log/nora. Aucun secret dans Git.

UFW conserve ses règles et autorise les ports SSH configurés/en écoute, la
connexion SSH courante si disponible,80 et443. Pas de reset ni de suppression
de volume. Les services tiers occupant les ports nécessaires sont détectés.

## Premier accès et reprise

À la fin, lire le lien privé indiqué par l’installateur :

    sudo cat /etc/nora/owner-link-prive

Lien utilisable une fois, valable30minutes. Puis créer/se connecter au compte MCP
et choisir fournisseur/modèle/identité dans l’onboarding. Aucune session Codex
d’une autre machine n’est reprise. Pour un nouveau lien :

    sudo nora-server access

Une installation partielle reprend avec sa révision et son adresse initiales ;
les secrets ne sont pas régénérés. Relancer la commande après correction du
diagnostic. Une installation terminée est reconnue et préservée. Une ancienne
installation sans marqueur bootstrap n’est pas écrasée ; son chemin de mise à jour
reste distinct. Le bootstrap n’est pas un remplacement de la restauration de données.

## Ajouter un domaine ou changer d’IP

Configurer le DNS ou la nouvelle IP, puis :

    sudo nora-server address https://nora.votre-domaine

La commande sauvegarde en privé la configuration, vérifie Caddy et HTTPS, conserve
comptes/credentials/projets/conversations et revient à l’ancienne adresse en cas
d’échec. Un journal de reprise protège un arrêt pendant le changement. Les
modifications globales Caddy étrangères ne sont pas écrasées silencieusement.

Cookies, connexions navigateur et abonnements Push sont attachés à leur origine :
reconnexion et autorisation des notifications sur la nouvelle adresse nécessaires.
Certains OAuth externes peuvent également nécessiter de reconnecter leur callback.

Pour réseau privé/test seulement, TLS interne explicitement demandé :

    sudo nora-server address https://IP-privee --tls internal

Sa racine Caddy doit être approuvée sur chaque client. Cela ne remplace pas le
certificat public utilisé par défaut pour une IP publique.

## Qualification et limites

Contrats d’archives, credentials, racines, Caddy réel, matrices de version/architecture,
AppArmor conditionnel, services et reprise couverts par tests. Le workflow manuel
Native installer matrix installe Nora sur VM GitHub Ubuntu22.04/24.04/26.04 et
Ubuntu24.04 ARM ; ces images ont des outils préinstallés, pas un OS vierge minimal. Le workflow protège
/opt (mode0777 propre aux runners) et écarte leur Node pour tester le téléchargement
officiel épinglé. Un serveur réel avec /opt modifiable par d’autres utilisateurs
est refusé avec diagnostic, sans changement silencieux de ses permissions.
Le test natif refuse tout hôte non explicitement isolé et n’appelle aucun LLM.
Sur Ubuntu22, un essai retire également Docker/Compose et leur ancien dépôt
de cette seule VM, pour exercer leur installation depuis le dépôt officiel.

Les résultats réellement obtenus, la vérification HTTPS public par IP et les
limitations restantes sont consignés dans docs/QUALIFICATION.md ; un workflow
ajouté ne constitue pas à lui seul un test réussi. Les tests physiques microphone/
notifications et la restauration complète restent des qualifications distinctes.
