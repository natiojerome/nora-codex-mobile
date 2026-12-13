# Exploitation des MCP locaux d’administration

Le contrat versionné est dans [la spécification](../specs/LOCAL-ADMIN-MCP.md).
Les cinq outils standard sont identiques pour Caddy, UFW et les tâches :
`admin_read`, `admin_plan`, `admin_apply`, `admin_operation_get`, `admin_rollback`.
Leur paramètre `change` reste propre à chaque ressource et strictement typé.

Le client MCP standard est `node dist/native-admin/stdio.mjs`, avec
`NORA_ADMIN_RESOURCE=caddy|ufw|automations` et `NORA_ADMIN_CLIENT_FILE` pointant
sur le fichier client privé. Le mode `--catalog` ne lit aucun credential ni état
système et refuse toutes les exécutions. Les anciennes commandes prototypes
`proxy_status/proxy_plan` et `firewall_status/firewall_plan` restent distinctes.
Elles ne sont pas le raccordement d’administration livré ici.

La passerelle de session utilise le SDK MCP réel pour chaque appel. Les noms
transmis au catalogue Nora sont `local_<ressource>_<outil>`. Les contrats JSON
Schema et leurs empreintes proviennent du vrai `tools/list` au build. Un profil
étranger au principal opérateur ne reçoit pas ces outils. Une mission read-only
reçoit seulement lecture, plan et consultation des opérations. Les spécialistes
nécessitent en plus la sélection du service dans leurs droits ; aucune sélection
existante n’est élargie automatiquement.

## Installation native

Sur serveur vierge, le bootstrap installe le service, le contrôle Caddy privé et une unité de liaison au premier compte principal. Le service reste en attente avant cette liaison. Les observateurs historiques restent séparés. Aucune migration implicite sur les anciens hôtes. Pour une installation manuelle, préparer une
release compilée, un lien `admin-current` et les prérequis, puis installer
`deploy/systemd/nora-local-admin.service`. Vérifier l’exécutable Node choisi pour
l’installation, les groupes et chemins avant activation.

Le service tourne comme root avec les seules capacités réseau/DAC nécessaires,
système de fichiers protégé, chemins d’écriture limités et socket privé. Son
répertoire `/run/nora-local-admin` est root:groupe-passerelle en 0750 ; le socket
est 0660. Le fichier client est root:groupe-passerelle en 0640 : format 1,
principal opérateur UUID, secret aléatoire local et chemin du socket. Ne jamais
mettre ce secret dans une instruction, un outil, Git, une sortie ou un rapport.
Les processus des modèles n’appartiennent pas au groupe de la passerelle.

La configuration root privée indique le fichier client, le répertoire du journal,
le socket Caddy privé, le serveur HTTPS à gérer, le dossier de sites dédié,
l’allowlist des ports applicatifs, les ports UFW protégés et l’API métier locale.
Le token API est lu depuis son fichier protégé. Ces choix sont une politique
opérateur ; aucun outil modèle ne peut les modifier.

Caddy doit importer un dossier exclusivement géré par ce service. Ce dossier et
ses parents ne sont pas accessibles en écriture au modèle ou à la passerelle.
L’API admin Caddy doit être réservée à root/Caddy sur un socket Unix dont le
parent est privé. Ne pas laisser son port TCP loopback accessible au modèle.
Lors d’une migration de transport, sauvegarder chiffré l’état et le SQL hors
machine, conserver un snapshot runtime privé, modifier uniquement `admin.listen`
via l’API vivante, comparer les empreintes des applications Caddy et vérifier
HTTPS. Ne pas recharger aveuglément le Caddyfile : des routes existantes peuvent
n’être présentes qu’en mémoire. Prévoir le dossier du socket au démarrage.

UFW doit déjà être actif. Le service ne l’active/désactive jamais. Il ne modifie
que les règles entrantes portant son commentaire UUID ; il préserve les règles
antérieures. Les ports SSH, HTTP/HTTPS et admin/base sont protégés. Les ports/plages explicites des règles non gérées sont réservés et affichés en
lecture ; un port déjà géré ne peut pas être adopté par un autre UUID. Les sources
acceptées sont `any`, une adresse IPv4 ou un CIDR IPv4. `any` produit les deux familles si IPv6 est
activé dans UFW. La lecture décrit les règles configurées et leurs copies actives,
pas une garantie de joignabilité : ordre, autres règles, réseau amont et service
écoutant déterminent aussi l’effet. Le port upstream Caddy est loopback et issu
d’une allowlist ; les ports admin sont interdits même s’ils y sont ajoutés.

## Utilisation et reprise

1. Lire la ressource et sa révision ; relever les limites opérateur.
2. Préparer le changement sur cette révision. Un plan ne modifie rien et ne
   valide pas le DNS, le certificat public ni les effets des occurrences futures.
3. Appliquer avec un nouvel UUID stable et la même révision. Une révision périmée
   est refusée ; relire et replanifier.
4. En cas de réponse perdue, consulter le même UUID. Ne pas produire un nouvel
   UUID pour contourner une issue inconnue.
5. Restaurer par une nouvelle opération ciblant le reçu réussi, seulement si
   l’état n’a pas changé depuis. Une politique opérateur devenue plus restrictive
   reste applicable au retour arrière.

Un reçu est durable avant le premier effet. Le serveur sérialise par ressource
(et profil pour les tâches), puis compare de nouveau l’état natif avant écriture.
Caddy utilise aussi [ETag/If-Match natif](https://caddyserver.com/docs/api#concurrent-config-changes) ; une réponse d’écriture seule n’établit
pas le succès. Une coupure du transport d’écriture ou une erreur de persistance du reçu final
reste une issue inconnue ; elle ne devient pas un simple échec rejouable. Le SDK
peut aussi refuser un argument avant tout effet : cette erreur reste INVALID.
Le serveur relit et compare les états complet avant/cible :
`succeeded`, `not_applied` ou `outcome_unknown`. Les snapshots du journal sont
privés et peuvent contenir la configuration Caddy complète ; seuls les reçus
épurés sortent du service. Une issue inconnue bloque toute autre écriture sur
la ressource. Un opérateur doit réconcilier un état mixte avant de continuer ;
le service ne tente pas de réparation aveugle ou de restauration globale.

Pour les tâches, la restauration ne concerne que la définition. Annuler une
création archive la tâche et garde son historique. Aucun travail, paiement ou
e-mail déjà déclenché n’est annulé par ce mécanisme. Les budgets et permissions
d’exécution existants continuent de s’appliquer aux occurrences.

## Qualification

Les tests ordinaires utilisent des pilotes synthétiques et un vrai SDK stdio /
socket privé. La suite PostgreSQL reste sur une base temporaire dédiée. Le test
opt-in `tests/native-local-admin.mjs` exige `NORA_ADMIN_ISOLATED=1` : l’exécuter
uniquement avec réseau ET fichiers UFW isolés, jamais directement contre l’hôte.
Il lance Caddy, sert un vrai backend HTTPS interne, teste persistance, rejeu et
rollback puis modifie/restaure des règles UFW de ce seul environnement.

La qualification systemd utilise `PrivateNetwork=true`, un bind privé pour
`/etc/ufw` et les verrous, et les protections du service livré. Le port HTTPS de
fixture est 10443 ; son CA et ses fichiers restent temporaires. Supprimer le
conteneur de qualification et les fixtures après récupération des preuves.
L’installation live se vérifie par lectures/plans sans créer de domaine ni règle
réelle. Comparer les routes, les règles et les connexions fournisseurs existantes.
