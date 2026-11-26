# Frontières de cette version

- Une installation par propriétaire ; les appareils clients partagent son compte,
  pas un environnement d'exécution de plusieurs utilisateurs sans confiance.
- API en loopback, jeton aléatoire en fichier privé, authentification avant les routes métier.
- PostgreSQL non publié et rôle runtime sans rôle d'administration ni droit de migration.
- Codex séparé du superviseur, environnement enfant filtré ; pas de secret SQL ou
  de jeton API transmis dans cet environnement. Dans Compose, UID1000 distinct du superviseur.
- Les credentials propres au fournisseur restent nécessaires au processus Codex.
  Ne pas promettre leur invisibilité absolue au modèle ou à un client autorisé.
- Profils read-only/workspace-write imposés par app-server, réseau des commandes
  désactivé. Les validations interactives sont refusées explicitement dans ce lot.
- Sous-agents, apps/plugins et outils MCP natifs non intégrés à nos quotas :
  désactivés ou refusés avant exécution, pas acceptés silencieusement.
- Aucun résultat venant d'un worker périmé accepté. Une écriture interrompue n'est
  pas répétée aveuglément ; réconciliation et audit d'opérateur disponibles.
- Les conteneurs limitent ressources, processus et espace temporaire. Les réglages
  sont explicites et modifiables ; ces valeurs sont des défauts d'exploitation.

Le backend n'est pas une sandbox d'hébergement public de code hostile. Le root
de l'hôte et l'opérateur Docker restent de confiance. Les instructions Markdown
guident le modèle, sans constituer une frontière de permission.

Les missions en lecture seule réessayables supposent le périmètre natif qualifié :
pas de MCP ni d'app donnant des effets externes. Une future intégration devra
qualifier ces effets, les quotas, l'idempotence et les permissions avant activation.
Les budgets financiers multi-fournisseurs ne sont pas implémentés dans ce lot.

En développement hors Compose, superviser le worker avec un service qui arrête
tout son groupe de processus après un crash ; ne pas supposer que SIGKILL du seul
parent annule tous les enfants ou les effets déjà produits. Dans le déploiement
Compose, la fin du conteneur termine ses processus et le redémarrage reprend la file.
