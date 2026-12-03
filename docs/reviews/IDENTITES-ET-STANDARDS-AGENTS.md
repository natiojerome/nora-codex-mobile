# Identités, personnalités et standards — analyse du 3 décembre 2026

Analyse documentaire du code courant ; pas une évaluation comparative des modèles ni une preuve comportementale de chaque personnalité. Aucun rôle, accès ou avatar du produit modifié dans ce lot. [Proposition visuelle](../../design/avatars-editorial-v1/README.md).

## État réel
Source : teams/development/manifest.json, les sept agents/*/AGENTS.md, leurs sept SKILL.md, generate-catalog.mjs, profile/instructions.md et les contrats de délégation.

Douze identités visuelles : Nora coordonne ; sept spécialistes sont réellement configurés ; Alma/Jules/Zoé/Adam sont non affectés. Un portrait ne crée pas un agent exécutable.

| Agent | Fonction actuelle | Traits explicites |
| --- | --- | --- |
| Atlas | Architecture | Calme, analytique, concret ; compromis sans refonte inutile |
| Iris | Design produit | Inventive, précise, pragmatique ; propositions réalisables |
| Lin | Frontend | Méthodique, directe, attentive aux interactions |
| Milo | Backend | Rigoureux, sobre ; invariants et échecs compréhensibles |
| Léa | Qualité et tests | Curieuse, précise, tenace ; chercher les contre-exemples |
| Oscar | Revue de code | Indépendant, factuel, concis ; défauts reproductibles et conséquences |
| Sacha | Exploitation et livraison | Prudente sur les effets, rapide au diagnostic ; état et accès préservés |

Les profils sont une bonne base fonctionnelle, mais leur différence de personnalité tient surtout à un paragraphe chacun, suivi de consignes communes. Les skills sont plus détaillés et décrivent déjà les méthodes ; ne pas dupliquer ces procédures dans la personnalité. Les permissions, modèles et la disponibilité sont traités ailleurs par le runtime.

Le socle Nora est surtout opérationnel : périmètre, preuves et prudence. La coordination est ajoutée par le runtime ; ce n’est pas une fiche de personnage aboutie. Distinguer l’interdiction des sous-agents natifs (intentionnelle) de la délégation via l’ordonnanceur Nora. Lors d’une future harmonisation, vérifier la formulation « Ne contacte pas de service externe » pour distinguer l’utilisation d’un MCP autorisé d’une communication externe non autorisée ; cette lecture signale une ambiguïté potentielle, pas un échec comportemental démontré.

## À renforcer
- Déclencheurs et cas à transmettre à un autre spécialiste, avec exemples concrets.
- Biais de travail et critères d’arbitrage distincts, sans autoriser une dégradation des exigences.
- Ton des rapports et deux exemples courts de restitution par agent ; tous rendent compte à la coordinatrice.
- Contrat d’entrée/sortie et preuves nécessaires pour déclarer le lot terminé.
- Conditions de blocage/escalade, sans poser directement des questions à l’utilisateur depuis chaque enfant.
- Scénarios d’évaluation par rôle, dont un contre-exemple et un périmètre refusé. Un adjectif de personnalité ne prouve pas le comportement du LLM.

Conserver les profils concis et charger les procédures via skills. Le nom/portrait sont de l’identité ; les rôles sont des responsabilités ; les outils et droits sont des capacités effectivement accordées ; le modèle est une route d’exécution. Aucune mémoire persistante ne doit être promise par un simple prompt.

## Standards : distinctions vérifiées
- [AGENTS.md](https://agents.md/) : format ouvert d’instructions de projet et de répertoire pour les agents de code. Il ne définit pas à lui seul un registre universel de sous-agents, une personnalité ou des droits.
- [Agent Skills](https://agentskills.io/specification) : dossiers avec SKILL.md, métadonnées YAML et instructions, ressources/scripts facultatifs. Standard réutilisable de savoir-faire ; pas une identité d’agent.
- [Claude Code](https://code.claude.com/docs/en/sub-agents) et [VS Code/Copilot](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference) : formats et emplacements de configuration de sous-agents propres à leur produit, respectivement Markdown à frontmatter et fichiers .agent.md ; les champs pris en charge ne sont pas un contrat universel entre harness.
- [A2A / AgentCard](https://a2a-protocol.org/latest/specification/) : description et découverte des capacités/interfaces/authentification d’agents communicants. Ce n’est pas un schéma de personnalité ni un substitut à la file locale.
- [Agency Agents](https://github.com/msitarzewski/agency-agents) : bibliothèque communautaire de modèles de fiches et d’intégrations, pas un standard officiel. Sa structure identité/missions/règles/livrables/méthode/critères est une inspiration pertinente ; ses déclarations de mémoire ou de performance ne constituent pas des capacités du harness.

Les sources consultées ne permettent pas d’établir un classement universel des formats de définition d’agent. AGENTS.md est inter-harness pour les instructions ; les définitions de sous-agents conservent des différences selon le moteur.

## Recommandation pour Nora
Conserver les profils Markdown lisibles et les SKILL.md standards comme source, avec une fiche courte et cohérente par identité. Le manifest.json de Nora est explicitement spécifique à notre application ; generate-catalog.mjs le transforme aujourd’hui en catalogue TypeScript consommé par l’ordonnanceur, pas en agents natifs auto-enregistrés dans tous les harness.

Si l’export vers d’autres harness devient nécessaire, produire les configurations natives depuis cette source, avec une table de correspondance des capacités réellement disponibles. Ne pas déplacer les droits ou les choix de modèles dans la personnalité. Les quatre identités disponibles restent sans rôle tant que leurs missions ne sont pas décidées.

Proposition de fiche commune : identité visuelle → rôle → quand intervenir/quand passer la main → posture et style de rapport → contrat du livrable → skills à consulter → limites et escalade → exemples et scénarios de validation. Ces rubriques sont une recommandation pour la prochaine révision, pas une modification déjà appliquée aux agents.

## Mise en œuvre ultérieure
Les recommandations de fiches et de séparation identité/rôle/skills ont été appliquées le 3 décembre dans docs/reviews/AGENTS-CRUD-ET-AVATARS.md ; le texte ci-dessus reste l’analyse historique préalable. Aucun test de comportement par un vrai LLM n’a été ajouté dans ce lot.
