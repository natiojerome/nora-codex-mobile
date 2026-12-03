# Auto-revue — inventaires outils, skills et connexions MCP

## Contrôle du périmètre

Auto-revue du diff ; aucune revue indépendante revendiquée. Le lot adapte les vues existantes et ajoute /outils. Il ne connecte aucun serveur ni fournisseur, n'active aucun skill et n'élargit aucune permission. Les noms/descriptions sont partagés entre les factories exécutables et l'inventaire authentifié ; le catalogue décrit les outils injectables des tours interactifs, pas une garantie de présence dans chaque historique natif.

## Constats et corrections

1. Confusion serveur/outils : les annotations MCP ne sont pas des autorisations. Distinction outils locaux, outils MCP seulement et quatre wrappers de lecture opt-in. Coffre jamais exposé au modèle.
2. Catalogue incomplet : le SDK agrège implicitement jusqu'à64 pages. Lecture explicite bornée à10 pages/300 outils, déduplication et signalement des curseurs répétés ou listes tronquées ; réponse réseau déjà bornée et origines/credentials existants conservés.
3. Skills incomplets : les skills embarqués par les spécialistes ne sont pas le catalogue natif. Section séparée issue de /team, état combinant sélection et disponibilité du spécialiste, configuration via l'équipe ; filtres communs et aucun deuxième switch contradictoire.
4. Dépendances non vérifiables : aucune déclaration standard exploitable dans ce contrat. Les détails signalent cette limite au lieu d'inférer des dépendances par mots-clés.
5. Cache après réinitialisation : resetData vidait les services sans invalider leur fraîcheur30s. Reproduction navigateur :4 cartes attendues,0 affichée. Invalidation du cache, des opt-ins et des états de chargement/action ; test avant/après.
6. Navigation et compte : génération/profil/route vérifiés aux réponses de l'inventaire ; test d'une réponse tardive après ouverture de Skills. Les liens entre les trois vues conservent le contexte de conversation et le retour contextuel.
7. Affichage : descriptions/noms échappés, détail en overlay, provenance et accès distincts, recherche/filtres fixes, compteurs et état partiel. Captures synthétiques sur320/390/768/1440 ; avertissement MCP rendu en bloc pour éviter une coupure artificielle entre texte et lien.

## Limites explicites

Les listes internes Codex/fournisseurs ne sont pas énumérées par ces API ; les MCP natifs directement configurés restent bloqués par le moteur. Les modules MCP locaux du dépôt ne sont pas inventés comme connexions actives. Les annotations MCP sont indicatives. Les dépendances de skills restent non vérifiées. Pas de nouveau connecteur générique, de contrôle d'installation factice ni d'appel LLM pour qualifier cet inventaire.

## Preuves

Specs : docs/specs/OUTILS-SKILLS-CONNEXIONS.md. Sémantique et sources : docs/architecture/CAPACITES.md. Tests dédiés backend et navigateur, régressions et PostgreSQL temporaire ; rapports et captures dans output/playwright/capabilities. La qualification HTTPS lit le vrai profil sans capture de données privées ni mutation métier et révoque sa session QA.


Validation livrée :98 backend (1 opt-in ignoré),32 PostgreSQL isolés,29 suites UI puis6 reprises ciblées finales,4 contrôles bundle ; types/565 frontières/format/build. HTTPS réel sur quatre formats et71assets,0écriture métier/0LLM, QA révoquée. Sources MCP du vrai profil :13/14/8/9outils ;5skills natifs et7skills spécialisés. Aucune anomalie bloquante conservée dans ce périmètre.
