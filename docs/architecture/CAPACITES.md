# Capacités : outils, skills et connexions MCP

## Vocabulaire et sources de vérité

| Objet | Fonction | Source dans Nora |
| --- | --- | --- |
| Outil | Une action exécutable avec arguments et contrôles | Déclarations des factories runtime et MCP tools/list |
| Skill | Une méthode réutilisable, avec instructions et ressources éventuelles | Catalogue natif SKILL.md ou dossier portable du spécialiste |
| Connexion MCP | Un transport/authentification vers un serveur exposant notamment des outils | Accès du profil et découverte MCP réelle |
| Fournisseur LLM | Un service qui fournit un modèle ; sa plateforme peut aussi fournir des outils | Configuration indépendante des fournisseurs |

Un MCP peut être local ou distant. Un outil local ne devient pas un MCP parce qu'un modèle l'utilise. Un skill peut utiliser plusieurs outils, un seul ou aucun. Sélectionner un skill n'accorde aucun droit ni credential.

## Inventaires livrés

- /outils : actions locales injectables et outils réellement annoncés par les quatre services intégrés et les serveurs MCP distants ajoutés au profil. Recherche sur nom, description, connexion et alias Nora ; filtres de provenance ; détails en overlay.
- /skills : catalogue natif de l'espace courant et compétences sélectionnées des spécialistes, regroupés séparément. La configuration des compétences spécialisées appartient au profil de l'agent.
- /connexions : états des services MCP, compte, accès, renouvellement et rotation ; opt-in Projets/Mémoire et ajout de serveurs distants HTTPS avec public/Bearer/OAuth. Fournisseurs LLM séparés dans leurs réglages.

GET /ui/tools renvoie les16 descriptions des factories exécutables (12 locales et4 lectures MCP encapsulées) ; il n'exécute rien. Métadonnées partagées dans server/contracts/nora-tools.ts, utilisées par les factories plutôt qu'une seconde liste de documentation indépendante.

Outils locaux : catalogue/délégation d'équipe ; lecture/création/modification/déclenchement des tâches ; lecture/configuration des règles d'événements ; lecture des sources webhook. Les sous-agents et automatisations ont des restrictions supplémentaires. Ce catalogue concerne les outils injectables des tours interactifs et ne certifie pas ceux déjà présents dans un ancien fil natif ou pris en charge par un modèle donné.

Les quatre wrappers MCP sont nora_projects_search, nora_projects_overview, nora_memory_search et nora_memory_get. Ils correspondent aux noms distants projects_search, projects_overview, memory_search et memory_get, selon l'opt-in et la connexion de ce profil. Les autres outils annoncés sont marqués MCP seulement : aucune transmission implicite au modèle. Aucune lecture de secret du coffre n'est ajoutée.

La découverte distante conserve les annotations readOnlyHint comme indications du serveur, pas comme autorisation. Pagination explicite bornée à10 pages et300 outils par service ; doublons par nom dédupliqués ; catalogue incomplet signalé, y compris curseur en boucle. Un serveur inaccessible n'est pas présenté comme un catalogue vide.

## Périmètres non énumérés ou non raccordés

Les outils internes de Codex et des plateformes fournisseurs ne sont pas publiés par ces endpoints ; ne pas en inventer la liste. Le moteur refuse actuellement les MCP natifs directement configurés dans Codex tant que leur politique d'autorisation n'est pas qualifiée.

Les packages indépendants mcps/firewall, mcps/reverse-proxy et mcps/automations existent dans le dépôt. Leur présence dans le code ou leur installation pour un client externe ne constitue pas une connexion au modèle Nora. Les aperçus firewall/reverse-proxy n'appliquent aucun changement. Leur futur raccordement à Nora exige une politique et une qualification dédiées ; aucun bouton Connecter factice n'est proposé.

Les dépendances de chaque skill ne sont pas structurées dans le contrat natif actuel : elles restent explicitement non vérifiées. Pas de déduction par mots-clés ni de format de dépendances propriétaire imposé à SKILL.md.

## Isolation et validation

Les endpoints utilisent les protections de session/origine existantes et ne publient aucun secret, chemin privé ou callback. Les inventaires MCP, opt-ins et skills sont ceux du profil actif ; réponses tardives de l'ancien profil ignorées. Aucune nouvelle activation ni connexion effectuée au déploiement.

Voir docs/specs/OUTILS-SKILLS-CONNEXIONS.md, tests/tool-inventory.test.ts, tests/remote-data.test.ts, tests/e2e/capabilities.mjs et la qualification HTTPS en lecture seule.

## Serveurs MCP distants ajoutés au profil

Le FAB de /connexions ouvre un overlay d’ajout. Public, Bearer ou OAuth PKCE (enregistrement dynamique/client ID public). Après découverte, l’utilisateur choisit les outils et leur portée : profil entier ou projets choisis. Aucun outil sélectionné par défaut ; actions exclues des missions en lecture seule. Recherche, pagination, suspension, changement de clé, reconnexion OAuth et suppression sont raccordés.

Les déclarations/credentials et le journal d’appels restent dans un dossier privé du profil géré par la passerelle. Le worker accède uniquement au courtier interne loopback authentifié. Les schémas sélectionnés deviennent des dynamicTools Codex ; la clé ne traverse pas le modèle. Les droits, versions et empreintes sont vérifiés à chaque appel, y compris si l’accès a changé après le début du tour. Une mutation d’issue inconnue interrompt la mission pour réconciliation, sans rejeu automatique.

La provenance reste visible : outil local, outil MCP annoncé, accès lecture/action effectivement sélectionné, connexion et projets autorisés. Les annotations readOnlyHint sont indicatives. Le skill n’accorde aucun accès. Le raccordement n’inclut pas les sous-agents ni les automatisations dans cette tranche ; pas de stdio, réseau privé ou import aveugle de la configuration native Codex. Voir [spec](../specs/AJOUT-CONNEXIONS-MCP.md).
