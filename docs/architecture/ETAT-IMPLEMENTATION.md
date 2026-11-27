# État vérifiable de l’implémentation

## Socle existant

Backend `server/` : API propriétaire, file PostgreSQL, workers, adaptateur Codex,
reprises et réconciliation. Déploiement tout-Compose précédemment qualifié,
conservé comme historique ; la nouvelle cible par défaut est native Ubuntu.

## Premier lot monorepo / MCP locaux

- Trois workspaces npm : `@nora/admin-core`, `@nora/firewall`, `@nora/reverse-proxy`.
- Deux serveurs MCP stdio séparés, SDK officiel 2.4.0. Aucun appel LLM nécessaire.
- Chaque MCP propose un état et un aperçu structuré : aucune mutation exposée.
- Deux observateurs locaux séparés, sockets Unix protégés par permissions OS.
- UFW : lecture des règles actives et configurées, même lorsque le pare-feu est inactif.
- Caddy : domaines extraits de la configuration disque adaptée par Caddy ; ne
  retourne pas la configuration brute. Ne certifie ni runtime ni certificat.
- Préflight Ubuntu en lecture seule et modèles d’unités systemd des observateurs.

## Non livré

Application des plans, retours arrière, audit durable, contrôle complet des ports
Docker et de l’accès SSH, vérification runtime/HTTPS, installateur natif complet,
services d’automatisation et frontend. Les aperçus ne sont pas des plans autorisés
ou des opérations persistées. Leur champ `executable` est toujours `false`.

Les observateurs ne sont pas installés sur l’hôte et les MCP ne sont pas raccordés
automatiquement au moteur Nora. Le refus des MCP natifs dans le socle Codex reste
en place tant que leurs effets et permissions ne sont pas intégrés à sa politique.
