# Inventaire du module MCP local Caddy

État réel : le dépôt construit @nora/reverse-proxy avec proxy_status et proxy_plan.
Aucun observateur/socket Caddy ni pont local vers le moteur n’est actuellement
raccordé à Nora sur nora-dev. Le catalogue UI ne répertorie que les MCP distants
et les outils applicatifs ; le module local est invisible.

Périmètre autorisé : rendre ce module et ses outils visibles dans MCP et Outils,
sans le présenter comme connecté ni activer d’accès système. Pas de modification
Caddy, route, certificat, service natif ou droits utilisateur. Aucun bouton de
connexion ou d’exécution sans service raccordé. L’accès à l’API admin Caddy depuis
un terminal n’est pas une preuve de raccordement de ce MCP.

Plan : catalogue généré via le véritable tools/list du SDK MCP lors du build,
lecture authentifiée /ui/mcp/local, carte du module local avec détails et recherche,
et mêmes outils dans Outils. Métadonnées issues du code livré, découverte au build,
status=not_exposed, exposed=false et aucun alias modèle. Ne jamais confondre
catalogue déclaré, observateur disponible et outil exposé à Nora.

Contrat format1 : liste des modules (identité, version, transport, description,
statut de raccordement et outils avec annotations lecture). Aucun chemin système,
commande, secret, configuration Caddy brute ou URL d’administration retourné.
Le catalogue doit être régénéré au build ; échec de découverte bloque le build,
pas de copie fictive en secours. Aucun appel de proxy_status/proxy_plan nécessaire
pour énumérer les outils, ni génération modèle.

Échecs : absence/format invalide du catalogue ->503, erreur locale distincte dans
les vues ; inventaire distant et outils applicatifs conservés. Une erreur de liste
MCP distante ne masque pas le module local. Authentification et origine habituelles.
Catalogue global de modules sans données métier d’un profil ; aucune nouvelle
permission d’exécution ou modification de grants.

Réception : comparer catalogue et SDK réel (deux outils readonly), API privée et
sans mutation, filtres/recherche/détails des deux vues, réseaux en erreur et profil
changé, géométrie320/390/768/1440, pas d’alias/exécution/connexion inventés. Types,
format/build/tests, PostgreSQL jetable pour la tranche API, auto-revue et HTTPS.
