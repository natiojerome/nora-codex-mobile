# nora-firewall — premier lot

Serveur MCP local stdio indépendant. Installer les dépendances à la racine avec
`npm ci --include=dev --ignore-scripts`, puis `npm run build`.

Le client MCP lance directement `node /opt/nora/current/mcps/firewall/dist/main.js`, avec
`NORA_FIREWALL_SOCKET=/run/nora-firewall/observer.sock` si un autre chemin est requis.
Ne pas utiliser `npm run` comme commande de transport : ses messages ne sont pas
le protocole MCP. Aucun port HTTP public ni credential modèle n’est nécessaire.

Outils livrés :

- `firewall_status` sans argument : état UFW, règles actives et configurées.
- `firewall_plan` avec `action` (`allow` ou `deny`), `port` et `protocol`
  (`tcp` ou `udp`) : aperçu d’une règle entrante depuis toute source.

L’aperçu n’applique rien et ne certifie ni priorité des règles, ni accès SSH,
ni exposition Docker. `executable=false`. Aucun outil `apply` n’est exposé.

L’observateur distinct utilise le mode `--observer` du même exécutable. Il lit
UFW via deux commandes fixes, sans paramètres de commande provenant du client.
Les futurs paquets natifs devront installer son unité et les permissions de socket.
Voir [les modèles systemd](../../deploy/systemd/README.md).

Les snapshots ne sont pas des sauvegardes complètes du pare-feu. L’exécuteur de
mutation et la qualification native de son cycle de vie restent à implémenter.
