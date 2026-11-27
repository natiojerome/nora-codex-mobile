# Nora / Prisme

Troisième piste indépendante. Signal, très apprécié par Jérôme, reste conservé
pour comparaison (voir ../CHOIX.md). Aucun remplacement du produit raccordé.

## Direction et couverture

DM Sans, papier clair, encre prune, framboise, ciel et vanille. Agents en rangées,
skills en fiches, personnalités empilées ; formulaires soulignés et étapes compactes.
Même logo et drone Nora, menu compact en trois rubriques.

Les conversations, projets, agents, skills, personnalités, prompts, modèles,
routines, événements, file, mémoire, fichiers et préférences de Signal restent
consultables. Leurs données, quotas, voix et exécutions sont simulés.

Le parcours ajouté comprend accueil, connexion au compte Nora/MCP, création du
compte, choix du fournisseur, autorisation ChatGPT simulée, attente et expiration,
clé API de démonstration, modèle, personnalité et configuration prête. Le centre
Connexions distingue compte, fournisseurs et MCP ; ajout HTTPS, nom de variable
d’environnement, consentement OAuth et états de refus/reprise sont illustrés.

## Contrat des formulaires

Cartouche Prototype permanent. Aucun appel API, compte, OAuth, LLM, MCP ou voix.
N’utiliser que les valeurs fictives préremplies. Les mots de passe et clés de démo
sont vidés à la soumission ; ni eux ni les adresses saisies ne sont persistés.
Seuls les choix, préférences et états simulés sont conservés localement, avec des
clés nora-prisme-* distinctes des autres pistes. Le code OAuth est fictif.
Ce prototype ne démontre pas une intégration de connexion réelle.

## Vérification et livraison

Sur nora-dev :
`PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/prisme/qualify.mjs`

Vues à 320×568, 360×780, tablette et desktop ; enchaînements, erreurs/reprises,
absence de données saisies dans localStorage et zéro requête /ui.
Les parcours métier hérités de Signal sont également exercés.
Captures et rapport : qualification/ui/prisme. Planches ensemble, connexions,
acces, erreurs, pilotage et details. Les planches ne sont pas des captures du produit.

Publication root : `python3 design/explorations/prisme/deploy.py`.
Ajout statique /lab/prisme/ seulement. Comparaison byte pour byte des autres fichiers
pour préserver le produit, Orbite et Signal. Aucun changement de service ou Caddy.
Vérification HTTPS : `node design/explorations/prisme/live.mjs --prototype`.
Boards HTML locaux uniquement, PNG publiés. DM Sans sous OFL (licence incluse).
