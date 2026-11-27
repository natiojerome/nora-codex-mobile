# État vérifiable de l’implémentation

## Disponible et qualifié sur nora-dev

- API propriétaire, file PostgreSQL, workers, adaptateur Codex, annulation,
  reprises et réconciliation. Les identifiants métier restent indépendants du moteur.
- Installation native Ubuntu : Node/Codex/Caddy, Docker pour PostgreSQL, services
  API/worker/passerelle, permissions et groupes séparés, sandbox Codex conservée.
- Mission réelle gratuite, lecture par outil, reprise du contexte dans un autre
  processus et résultats conservés après redémarrage des services.
- Quatre workspaces npm : admin-core, firewall, reverse-proxy et web.
- Deux MCP stdio indépendants, observation et aperçus non exécutables. Leurs
  observateurs ont été testés sous systemd puis arrêtés pour économiser la mémoire.
- UFW : règles actives/configurées, accès temporaire au seul verrou UFW.
- Caddy : domaines de la configuration disque, sans exposer sa configuration brute.
- UI publiée : QG, conversation texte, espace démo, activité, annulation,
  connexion personnelle et déconnexion. Personnages et couleurs validés réutilisés.
- Sessions privées côté serveur ; aucun jeton API dans le navigateur.

## À implémenter ou qualifier

- Mutations et rollback des MCP UFW/Caddy, plans persistants, audit durable et
  inventaire complet d’exposition Docker. Les aperçus actuels ne sont ni des
  autorisations ni des opérations persistées : executable reste false.
- Voix mobile, notifications, comptes multiples et récupération autonome d’accès.
- Connexion des vrais projets et autres données de nora-mcps.
- Automatisations horaires/événements, exécuteurs déterministes, délégation et
  routage de modèles/budgets avancés.
- Installation complète depuis une seconde VM vierge : ce lot qualifie
  l’installation par étapes puis sa réexécution sur le serveur dédié.
- Les108 écrans de référence ne sont pas108 écrans fonctionnels.

Le refus des MCP natifs dans l’adaptateur Codex reste en place tant que leurs
effets et quotas ne sont pas intégrés. Les deux MCP lecture sont utilisables
indépendamment via un client MCP local autorisé. Le service de sauvegarde du
harness reste reporté ; Git conserve uniquement le code et les preuves non secrètes.

Preuves récentes : qualification/native et qualification/ui. Les rapports
foundation/admin conservent l’historique des lots précédents, pas un état courant
implicite de toutes les fonctionnalités.
