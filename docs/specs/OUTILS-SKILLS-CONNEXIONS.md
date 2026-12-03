# Outils, skills et connexions MCP

## Périmètre et état réel

Les quatre services distants Projets, Mémoire, Conversations et Coffre annoncent leurs outils via MCP tools/list. Le worker n'en expose à Nora que quatre lectures encapsulées, selon le profil. Les outils de tâches, règles, webhooks et délégation sont des outils locaux injectés par Nora, pas des connexions MCP. Les skills natifs ont un catalogue distinct ; leurs dépendances ne sont pas déclarées de façon structurée et ne doivent pas être inventées.

## Contrats

GET /ui/tools, authentifié et sans cache : métadonnées des outils injectables Nora, issues des mêmes définitions que les factories exécutables, sans schémas, chemins, credentials ou appels d'outil. Métadonnées de lecture/écriture et provenance explicites. Le catalogue décrit les outils des conversations interactives ; les sous-agents, automatisations, phases de synthèse et modèles sans outils ont des restrictions supplémentaires.

Découverte bornée à10 pages et300 outils par service, doublons dédupliqués, catalogue incomplet signalé. Les listes MCP restent découvertes via /ui/data/status ; distinction annotations de serveur (indicatives) et accès réellement exposé par Nora. Projets/Mémoire : quatre alias de lecture seulement, opt-in. Les autres actions MCP restent utilisables via les interfaces humaines raccordées, sans prétendre qu'elles sont toutes autorisées au modèle. Coffre : jamais de secret au modèle. Le catalogue ne prétend pas énumérer les outils internes Codex/fournisseurs non publiés par ces API.

## Interface Onde

Trois destinations reliées : /outils, /skills et /connexions. Navigation, titre Connexions MCP et icônes cohérents. Outils : recherche, filtres Local/MCP, compteurs, provenance, distinction Nora/interface et accès détaillé en overlay. Services MCP : état, nombre annoncé, catalogue effectif, accès/rotation/profils existants conservés. Skills : méthode et portée, activation réelle inchangée, dépendances non vérifiées explicitement. Les skills spécialisés de l'équipe sont listés séparément avec liens vers leur configuration effective ; ne pas les confondre avec l'activation native.

## États et garanties

Chargement, absence, catalogue indisponible et résultats filtrés vides distincts. Aucune liste fictive de secours. Lectures bornées aux services connus, ni URL ni secret saisi. Réponses périmées invalidées lors navigation/profil. Les filtres ne changent aucune permission. Aucun nouveau contrôle d'installation MCP non raccordé.

## Réception

Tests cohérence définitions/runtime, auth et absence d'appel/outils mutateurs lors inventaire ; isolation et origine gateway. UI listes longues, recherche/filtres, détails, accès off/on et serveur indisponible, retour navigation/profil, quatre formats320/390/768/1440. Régressions complètes, PostgreSQL isolé pour contrat HTTP modifié, auto-revue, QA HTTPS lecture seule sans appel LLM ni mutation utilisateur. Documentation et sauvegarde GitHub.
