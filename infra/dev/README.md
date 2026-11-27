# Nouveau serveur Hetzner dédié au développement de Nora

Décision de Jérôme le 27 novembre 2026 : poursuivre le développement et les tests
sur un nouveau serveur Hetzner dédié à ce projet. Ne plus utiliser l’hôte Nora
ou le serveur nora-tests plein pour les essais système de ce projet.

Statut : création du CX33 `nora-dev` autorisée par Jérôme à 8,99 € HT/mois
IPv4 comprise, mais le catalogue fournisseur indique CX33 indisponible dans
les trois localisations européennes (fsn1, nbg1, hel1). Serveur non provisionné.
L’alternative x86 4 vCPU/8 Go disponible, CPX32 à Helsinki, coûte 30,49 € HT/mois
IPv4 comprise et exige une nouvelle décision. Voir `preflight.json`.
Aucune commande de création ni dépense engagée. Le projet peut encore recevoir
des modifications de documentation locales ; les travaux exécutables suivants
seront déplacés sur la nouvelle machine une fois son accès validé.

## Cible technique proposée

- Ubuntu 24.04 LTS x86_64, pour rester dans le périmètre déjà exploré.
- Proposition initiale : 4 vCPU, 8 Go de RAM, 80 Go de disque ; offre, disponibilité
  et coût à vérifier avant commande, sans dimensionnement supérieur implicite.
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
