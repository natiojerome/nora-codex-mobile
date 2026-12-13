# État vérifiable de l'implémentation

> État courant au 8 décembre : voir [bilan et audit](../BILAN-2026-12-08.md). Les tranches datées ci-dessous conservent leur contexte historique.

Référence au 1 décembre 2026 : [bilan fonctionnel et audit](../BILAN-2026-12-01.md)
et [ordre des lots](../PLAN-INTEGRATION.md). Les anciennes qualifications restent
datées ; un ancien écran ou test ne qualifie pas une fonctionnalité future.

## Socle effectif

- Interface Onde, 37 routes produit, mobile et desktop ; aucune maquette en secours.
- API et worker natifs, file PostgreSQL, adaptateur Codex, baux, reprises,
  idempotence, annulation, permissions et réconciliation.
- Compte MCP dans Nora, onboarding fournisseur, connexions privées et profils
  simultanés. Cookie validé puis portée requête ; jamais un compte choisi dans le body.
- Conversations durables, titre/modèle/mode par fil, bibliothèque et sauvegarde MCP,
  corbeille/restauration, import/reprise MCP par instantané borné et liaison unique.
  Contrôle de source avant modèle ; aucun ancien message republié. Pièces jointes
  non importées, aucune fusion automatique. Les brouillons vides ne sont pas publiés.
- Projets MCP versionnés, workspaces dédiés et instructions standards.
- Sept spécialistes de développement avec profils/skills portables, overrides par
  compte, délégation durable, parent sans slot en attente et synthèse Nora.
- Skills natifs, création/import avec aperçu, activation, personnalités héritées
  et snapshot des instructions par mission.
- Mémoire MCP sourcée, édition/oubli et outils modèle de lecture opt-in.
- Dictée native Codex/ChatGPT vers un brouillon ; synthèse navigateur.
- Prompts et préférences serveur par compte, CAS et reçus ; drafts par onglet.
- Les modules historiques UFW et Caddy exposent observation et aperçu. Le service
  natif d’administration distinct couvre Caddy, UFW et les tâches récurrentes sur
  l’installation de développement. Il journalise les demandes avant effet,
  contrôle la révision et propose un retour arrière conditionnel. Son installation
  sur un hôte vierge reste à qualifier.

## Emplacements et frontières

Backend : server/contracts, core, application, modules et interfaces ; assemblage
dans server/app. Le déplacement complet vers des workspaces dédiés est une cible,
pas un préalable à chaque correction. Exports npm explicites pour admin-core,
firewall, reverse-proxy et web ; vérification automatisée des frontières.

Profil initial : chemins historiques conservés. Nouveaux profils :
/var/lib/nora/engine-profiles/<uuid>/codex, UID/GID privé et configuration dans
/etc/nora/engine/profiles/<uuid>. Compte MCP sous /var/lib/nora/web/account,
personnalités privées sous /var/lib/nora/personas. Ne pas copier ces secrets en Git.

Le worker sélectionne le profil depuis le propriétaire enregistré de la mission.
Les préférences utilisent /v1/preferences et PostgreSQL RLS ; elles suivent les
appareils de cette installation, sans réplication entre installations.

## À poursuivre

Délégation multi-lots/DAG, routage/budgets,
automatisations horaires/événements et exécuteurs non LLM, télémétrie contexte/
quotas/resets, voix continue, notifications et application mobile, autres capacités
MCP/CLI et mutations UFW/Caddy. Installation complète sur nouvelle VM et restauration
restent à qualifier. Les sauvegardes automatiques du harness restent reportées.

Spécifications actives dans docs/specs ; preuves dans qualification et revues dans
docs/reviews. Les tableaux du bilan distinguent fonctionnalités livrées et limites.

## 1 décembre 2026 — routes de spécialistes et quotas

Migration additive 015 : limites/version, réservations quotidiennes et cooldowns
par compte sous RLS. Sélection pure dans core/routing, catalogue profil résolu
hors transaction puis snapshot figé, version équipe vérifiée. Le worker revérifie
les tarifs gratuits ; la file réserve un départ API atomiquement et applique les
pauses. Quotas App Server réels et usage du dernier contexte, overlay et choix du
modèle/niveau par spécialiste. Aucun plafond monétaire, fallback payant, DAG ou
automatisation ajoutés. Voir specs/ROUTAGE-QUOTAS-BUDGETS.md.


## Tâches récurrentes, tranche du 1 décembre
Horloge indépendante server/app/automations.ts, core/schedule.ts sans SDK,
application/automation-cycle.ts et port Automations, dépôt PostgreSQL et migration
016 sous RLS. Script borné dans modules/automation-scripts, bypass du moteur et
des réservations API ; missions agent readonly ordinaires avec snapshot. MCP
mcps/automations autonome et routes privées /ui/automations, page Onde /taches.
Les scripts utilisateur/événements et mutations automatiques restent futurs.


## 4 décembre — Fiches agents

Gestion de l’agent principal et des spécialistes réunie dans Agents ; formulaire après lecture de la fiche, guides avancés et capacités réellement raccordées. Les ressources d’identité/personnalité/moteur/permissions conservent leur stockage et leur isolation. Le mode propre au spécialiste est borné par la demande, figé au plan et appliqué à l’enfant. Voir docs/specs/FICHES-AGENTS-UNIFIEES.md pour les critères ; les preuves de qualification sont suivies séparément.
