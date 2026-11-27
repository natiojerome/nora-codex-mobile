# nora-reverse-proxy — premier lot

Serveur MCP local stdio indépendant de `nora-firewall`. Après construction à la
racine, le client lance directement :

```text
node /opt/nora/current/mcps/reverse-proxy/dist/main.js
```

`NORA_PROXY_SOCKET` sélectionne le socket ; défaut :
`/run/nora-reverse-proxy/observer.sock`. Aucun LLM nécessaire pour ces outils.

Outils livrés :

- `proxy_status` sans argument : domaines extraits du Caddyfile disque.
- `proxy_plan` avec `domain` et `upstreamPort` : aperçu vers
  `127.0.0.1:<port>`. Ni chemin, ni commande, ni Caddyfile libre en entrée.

L’observateur `--observer` appelle `caddy adapt` sur `/etc/caddy/Caddyfile`.
Il ne renvoie pas la configuration brute, ne recharge pas Caddy et ne vérifie
ni runtime, ni backend, ni certificat. L’aperçu est non exécutable et peut
signaler un nom déjà présent. Aucun outil `apply` n’est exposé.

`caddy adapt` vérifie l’adaptation syntaxique ; cela ne remplace pas une validation
complète, la vérification des domaines, des ports et des droits sur les sites.
Voir [les modèles systemd](../../deploy/systemd/README.md).
