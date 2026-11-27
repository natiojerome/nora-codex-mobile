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
- UI Station claire publiée : 128 routes HTML/CSS navigables, logo Nora, drone et composants communs. Conversations, missions, journal, annulation et sessions raccordés. Prompts, brouillons, préférences et archives/restauration sur l’appareil ; fichiers texte inclus dans les demandes.
- Catalogue et mode maquette explicite pour tous les écrans. 38 vues liées aux API, 16 locales, 15 états/limites réels, 59 aperçus de services absents. Voir design/station-claire/IMPLEMENTATION-WEB.md.
- Sessions privées côté serveur ; aucun jeton API dans le navigateur.
- Onboarding : création/connexion au compte MCP dans Nora, sans onglet externe, client Nora distinct,
  propriétaire unique, accès Mémoire/Projets/Coffre privés enregistrés. Leur
  utilisation dans le moteur reste à raccorder. Voir ../ONBOARDING.md.

- Configuration initiale du moteur : ChatGPT, OpenAI API et OpenRouter visibles,
  autorisation native ChatGPT par code, clés API privées, catalogue réel, modèle,
  effort, nom et fuseau persistés. Le worker recharge le choix à chaque run.
  Les nouvelles demandes sont bloquées tant que la configuration est incomplète.
  La connexion personnelle ChatGPT a été validée ensuite ; aucun
  appel de génération n’est effectué pendant cette configuration. Voir ../ENGINE-SETUP.md.

- Projets MCP raccordés : liste/recherche/filtre, fiche, prochaine action,
  critères/preuves, édition, objectifs, tâches, blocages et décisions. Versions
  imposées et créations rejouables sans doublon. Connexions : découverte réelle
  et autorisation Conversations dans Nora, sans rotation des trois autres accès.
  Lecture de l’historique partagé après consentement ; nouveaux échanges locaux.
- Fournisseur ChatGPT personnel connecté : réponse réelle gpt-6.1-sol/medium
  qualifiée via la file. Correction du premier message avec UUID local temporaire.
  Voir ../PROJECTS-DATA.md pour preuves et limites.

## À implémenter ou qualifier

- Mutations et rollback des MCP UFW/Caddy, plans persistants, audit durable et
  inventaire complet d’exposition Docker. Les aperçus actuels ne sont ni des
  autorisations ni des opérations persistées : executable reste false.
- Voix mobile, notifications, comptes multiples et récupération autonome d’accès.
- Association projets MCP/workspaces et synchronisation des nouvelles conversations
  avec les baux distants ; outils Mémoire/Coffre et utilisation par le LLM.
- Automatisations horaires/événements, exécuteurs déterministes, délégation et
  routage de modèles/budgets avancés.
- Installation complète depuis une seconde VM vierge : ce lot qualifie
  l’installation par étapes puis sa réexécution sur le serveur dédié.
- Les 128 vues intégrées ne représentent pas 128 fonctions métier raccordées : les 59 aperçus restent identifiés et ne simulent pas de succès backend.
- Synchronisation serveur des Prompts/préférences/archives et télémétrie réelle contexte, quotas et tokens. Le modèle par défaut est maintenant configurable.

Le refus des MCP natifs dans l’adaptateur Codex reste en place tant que leurs
effets et quotas ne sont pas intégrés. Les deux MCP lecture sont utilisables
indépendamment via un client MCP local autorisé. Le service de sauvegarde du
harness reste reporté ; Git conserve uniquement le code et les preuves non secrètes.

Preuves récentes : qualification/native et qualification/ui. Les rapports
foundation/admin conservent l’historique des lots précédents, pas un état courant
implicite de toutes les fonctionnalités.
