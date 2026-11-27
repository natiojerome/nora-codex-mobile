# Unités natives — premiers modèles

Ces unités concernent uniquement les observateurs en lecture des deux MCP.
Elles ne sont pas installées automatiquement. Leur syntaxe est contrôlée ;
leur exécution sous systemd reste à qualifier sur un Ubuntu isolé.

Le déploiement devra créer `/opt/nora`, construire les workspaces et créer
séparément les groupes `nora-firewall-readers` et `nora-proxy-readers`.
Seuls les clients autorisés rejoindront le groupe de lecture correspondant.
Node est attendu en `/usr/bin/node`, UFW en `/usr/sbin/ufw`, Caddy en `/usr/bin/caddy`.

Ne pas lancer directement un MCP stdio en root. Les unités démarrent un
observateur restreint ; le client MCP sans privilèges lit son socket Unix.
Aucun outil d’écriture n’est livré ici. Les futurs exécuteurs de mutation auront
leurs propres opérations et droits ; l’observateur ne deviendra pas un shell.

Pas de redémarrage automatique dans ces premiers modèles : une terminaison
brutale peut laisser un socket à inspecter. Le code refuse d’effacer un socket
préexistant. Le futur installateur devra gérer ce cycle sans supprimer un socket
encore utilisé. Aucun fichier système existant n’est modifié par ce dossier.

`node scripts/check-systemd.mjs` vérifie une copie temporaire de ces modèles avec
le chemin Node de la machine de test. Le runner GitHub utilise un chemin de
toolcache différent de `/usr/bin/node`. L’installateur natif devra également
résoudre le chemin réel du binaire installé avant de rendre les unités.
