# Unités natives d’observation MCP

Les deux observateurs lecture ont été exécutés et qualifiés sur nora-dev.
`configure.py` résout Node et le chemin `/opt/nora/current`, crée les groupes
séparés, installe les unités et le tmpfile UFW. Les services restent arrêtés par
défaut pour limiter la mémoire ; l’opérateur peut les démarrer à la demande.

Les clients autorisés utilisent les groupes nora-firewall-readers ou
nora-proxy-readers. Ne pas lancer les clients MCP stdio en root. Le serveur
privilégié expose uniquement son snapshot via un socket protégé, jamais un shell.

UFW crée/prend `/run/ufw.lock` même pour consulter l’état. L’unité autorise ce seul
fichier en écriture ; systemd-tmpfiles le prépare au démarrage. Les fichiers de
règles restent en lecture seule. Le namespace réseau de l’hôte est conservé pour
observer le vrai pare-feu. Caddy ne dispose pas de cette exception.

`node scripts/check-systemd.mjs` vérifie la syntaxe dans une copie temporaire
avec le Node du runner. La qualification native distincte est conservée dans
qualification/native/observers.json. Les futurs exécuteurs de mutation restent
à implémenter avec leurs propres droits et contrôles.
