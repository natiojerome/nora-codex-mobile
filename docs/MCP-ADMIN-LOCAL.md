# MCP d’administration locaux — cible retenue

Statut : deux MCP stdio implémentés pour observation et aperçus non exécutables.
Mutation, audit durable et raccordement au moteur restent à réaliser. Voir
[l’état précis](architecture/ETAT-IMPLEMENTATION.md).

Deux serveurs MCP indépendants sont installables sur le serveur administré :

- `nora-firewall` : administration du pare-feu UFW.
- `nora-reverse-proxy` : administration du reverse proxy Caddy.

Chacun a son entrée exécutable, sa configuration client, ses permissions, son
état et son cycle de vie. Ils peuvent être installés, activés, mis à jour et
retirés séparément. Ils restent indépendants du moteur Nora, du fournisseur et
des skills. Aucun serveur d’administration agrégé n’est requis.
Le client/harness MCP appelle les outils pour le modèle ; un modèle seul
n’établit pas une connexion MCP.

## Transport et privilèges

- stdio pour les clients installés sur le même serveur : pas de port public.
  Chaque client lance un processus par MCP activé, sans privilèges administrateur.
- Chaque MCP dispose de son exécuteur local privilégié restreint, joint par un
  socket Unix distinct, avec permissions OS et vérification de l’identité de
  l’appelant. L’exécuteur UFW n’a pas de commande Caddy, et inversement.
- Aucun shell arbitraire, sudo général, chemin de fichier libre ou Caddyfile
  complet fourni par le modèle. Entrées structurées et opérations autorisées.
- Les droits portent sur les opérations et les ressources, pas sur le nom du
  modèle. Le MCP applique ses contrôles même si le client ne présente pas d’UI.
- Un éventuel accès distant sera un transport authentifié distinct ; ne pas
  exposer le service privilégié derrière le reverse proxy par défaut.

## Surface cible (outils de mutation non encore livrés)

| Serveur MCP | Outils |
| --- | --- |
| `nora-firewall` | `firewall_status`, `firewall_plan`, `firewall_apply` |
| `nora-reverse-proxy` | `proxy_list`, `proxy_status`, `proxy_plan`, `proxy_apply` |

Chaque serveur expose aussi `operation_get`, `rollback_plan` et `rollback_apply`,
limités à ses propres opérations.

Un plan contient les changements précis, la version de l’état lu, sa durée de
validité et les effets attendus. L’application prend un identifiant de plan et
une clé d’idempotence, jamais une nouvelle commande libre. La politique locale
et l’autorisation du demandeur déterminent si l’action peut être exécutée ;
le plan technique ne crée pas une obligation de confirmation humaine pour
chaque action déjà autorisée.

Pour chaque serveur MCP, l’état et l’audit sont locaux, durables et communs à
ses instances clientes. Les deux MCP ont des stockages séparés. Un verrou
interprocessus par ressource protège les modifications concurrentes. Un résultat reste en
cours ou incertain tant que l’état réel n’a pas été vérifié ; ne pas rejouer
aveuglément après une coupure. Un plan périmé par une modification externe est
refusé et doit être recalculé.

## Périmètre à qualifier

- Préserver SSH, les règles UFW existantes et les règles hors périmètre Nora.
- Inspecter les ports Docker publiés, sans prétendre qu’UFW les filtre tous.
- Gérer les sites Caddy appartenant à Nora sans écraser les autres sites.
- Valider la configuration avant reload, conserver la version précédente,
  contrôler le service et exposer séparément l’état du certificat HTTPS.
- Préparer un retour arrière vérifié ; ne pas promettre l’atomicité entre UFW,
  Caddy, DNS et applications, ni restaurer un ancien état en écrasant un changement
  concurrent. DNS et déploiement d’application sont hors de ces deux MCP.
- Tester sur un hôte isolé, notamment une coupure en cours d’opération et le
  maintien d’accès SSH, avant installation sur un serveur existant.

Le futur installateur prévoit séparément chaque MCP et son exécuteur local,
avec leurs droits propres. Il ne connecte pas automatiquement les deux à tous
les agents.
Les skills pourront ensuite orchestrer ces outils, par exemple publier un site
ou diagnostiquer un accès. Ils ne dupliqueront pas la logique système.

Référence : [transport stdio MCP](https://modelcontextprotocol.io/docs/learn/architecture).
