# Nouveau serveur Hetzner dédié au développement de Nora

Décision de Jérôme le 27 novembre 2026 : poursuivre le développement et les tests
sur un nouveau serveur Hetzner dédié à ce projet. Ne plus utiliser l’hôte Nora
ou le serveur nora-tests plein pour les essais système de ce projet.

## Machine créée et accès vérifiés

`nora-dev` : **CPX02 à Helsinki**, Ubuntu 24.04 x86_64, IPv4 `2.29.218.6`.
1 vCPU, 1 Go RAM, 20 Go disque, 2 Go swap. Prix serveur vérifié auprès du
fournisseur : 4,99 € HT/mois ; IPv4 : 0,50 €, soit **5,49 € HT/mois** hors
surconsommation et options. Aucun backup payant, volume ou autre option ajouté.
Les ressources restent facturées tant qu’elles existent, même éteintes.

Après l’indisponibilité du CX33, Jérôme a précisé vouloir un serveur peu cher
pour tester. Le CPX02 est choisi sous le plafond déjà autorisé, sans commander
l’alternative CPX32 plus chère. `preflight.json` reste la trace de la recherche
précédente ; l’état courant vérifié est dans `server.json`.

Accès depuis l’hôte Nora : `ssh nora-dev` (compte de développement sans sudo) et
`ssh nora-dev-root` (maintenance). Clé durable dédiée conservée hors Git ; clé
hôte enregistrée au premier contact sur l’IP fournie par l’API authentifiée,
puis vérification stricte. Les deux connexions ont été revérifiées après UFW.
Aucune clé privée n’est copiée dans le dépôt ou sur le serveur de développement.

`bootstrap-host.sh` prépare uniquement cette machine nommée `nora-dev` : compte,
Git, répertoire de projet, swap et UFW en préservant les ports SSH détectés.
`install-node.sh` installe Node24.22.3 natif depuis l’archive officielle dont le
SHA256 est épinglé ; ce n’est pas l’installateur général du produit.
Les futurs services devront résoudre le binaire Node sous `/usr/local/bin`.

Nora complète, Docker et Codex restent à installer. Caddy est maintenant installé
pour le domaine de validation. Aucun compte ou session
fournisseur LLM n’a été copié implicitement.

## Cible technique proposée

- Ubuntu 24.04 LTS x86_64, pour rester dans le périmètre déjà exploré.
- Petite machine retenue pour tester à faible coût. Commencer avec une exécution
  et des builds séquentiels. Le swap absorbe des pointes, pas une charge soutenue.
  Mesurer disque/mémoire avant d’augmenter la concurrence ou de lancer une pile complète.
- Un dossier `/projects/nora-codex-mobile` pour les sources et les tests.
- Installation native de Node.js, Codex, Caddy et UFW ; PostgreSQL Docker.
- Les projets et tests utilisent des conteneurs seulement lorsqu’ils en ont besoin.
- Ne pas y installer les services de données partagées déjà hébergés sur nora-mcps.

## Accès et reprise

Conserver une clé SSH de maintenance durable, hors Git, et vérifier une connexion
avant toute restriction du pare-feu. Ne retirer une clé qu’après avoir vérifié
son remplacement. Ne pas copier en bloc les secrets ou sessions d’un autre hôte.
Le dépôt privé sert de point de restauration du code ; il ne sauvegarde pas
l’état PostgreSQL ni les secrets. Le dispositif complet de sauvegarde du harness
reste une étape distincte déjà reportée.

## Qualification à réaliser sur cette machine

1. Accès SSH, versions, ressources et ports initiaux.
2. Installation native à partir du dépôt et diagnostic reproductible.
3. Services systemd et observateurs MCP sous leurs comptes et groupes réels.
4. Application/reprise/réconciliation/retour arrière des outils UFW et Caddy,
   avec accès de maintenance préservé et vérifié après chaque changement réseau.
5. File PostgreSQL, exécution Codex et tests d’intégration, puis interface mobile,
   automatisations et autres modules au fur et à mesure.

Un test des restrictions réseau/système doit viser ce serveur dédié. Un essai
Docker reste un complément ; il ne remplace pas la qualification native Ubuntu.

## Premier contrôle sur la petite machine

Le dépôt a été transféré avec son historique Git, sans credentials GitHub ni
secrets du serveur Nora. Origin référence le dépôt GitHub privé ; son accès
réseau authentifié depuis cette machine reste à configurer si nécessaire.
Le commit `c55b9b9` a passé nativement : npm ci, typage/frontières, formatage,
compilation et 12 tests unitaires/MCP. La suite PostgreSQL est explicitement
ignorée sans base de test : elle ne fait pas partie de ce résultat.

Après ces contrôles : environ 14 Go libres, swap utilisé nul. Cela qualifie le
build et ces tests légers sur 1 Go ; pas la pile complète avec PostgreSQL,
Codex et plusieurs agents. Ne pas déduire une capacité de charge de ce résultat.

## Domaine de validation UI

**https://dev.natio.re** pointe sur ce serveur via une entrée A OVH à TTL300.
Ce sera l’adresse partagée de revue de l’interface Nora, sur téléphone,
tablette et navigateur. Elle affiche actuellement un message d’accueil texte ;
aucune application ni galerie d’images n’a été publiée implicitement.

`enable-preview.sh` installe Caddy depuis son dépôt stable officiel et ajoute
un fichier de site séparé, en conservant la configuration initiale. Caddy est
natif et gère HTTPS. Vérification externe : HTTP200 en HTTPS avec validation
TLS normale, redirection HTTP308, résolution autoritaire et via deux résolveurs
publics. Voir `preview.json`. Le frontend remplacera ensuite ce placeholder.

Le site envoie `noindex, nofollow` et `no-store` ; ces en-têtes ne constituent
pas une authentification. Ne jamais publier secrets, sessions ou informations
réelles privées dans les futures versions de démonstration publiques.
L’API Nora n’est pas exposée par cette configuration. Le port admin Caddy2019
reste en loopback. Les futurs MCP de mutation ne sont pas impliqués ni qualifiés
par ce déploiement manuel.


## État actuel — onboarding MCP

Le placeholder historique décrit plus haut est remplacé par l’application
Station claire. Le 27 novembre, le compte MCP devient obligatoire avant
l’accès aux missions : inscription ou connexion sur mcps.natio.re, puis
consentement de rattachement. Le premier lien opérateur prépare ce parcours ;
il ne donne plus accès directement aux données. Le catalogue design reste public.
Voir ../../docs/ONBOARDING.md et les preuves qualification/ui/onboarding.
