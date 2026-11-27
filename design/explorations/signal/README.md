# Nora / Signal

Alternative à Orbite, que Jérôme apprécie mais souhaite comparer à une autre direction.
Prototype distinct de l’application raccordée et d’Orbite. Données, voix et exécutions
simulées, cartouche Prototype permanent, zéro API et clé de stockage locale dédiée.

## Direction
Outfit, papier vert très pâle, encre verte et accents cobalt. Composition du chat,
de l’accueil vocal, des projets et du menu revue. Agents, skills et personnalités
ont des rôles et des icônes distincts ; le contexte du fil les rend accessibles.
Menu Espace / Nora / Système, quatre liens par onglet, sans défilement à 320×568.

## Couverture
| Zone | Vues et interactions |
| --- | --- |
| Quotidien | QG vocal, conversations séparées, renommage, Prompts |
| Projets | Liste, objectifs, équipe, skills, personnalité, fichiers |
| Agents | Répertoire, profil, création, pause, modèle et skills associés, délégation |
| Skills | Bibliothèque, recherche, catégories, activation, création/édition, SKILL.md |
| Personnalités Nora | Focus/Complice/Capitaine, création, sliders et prompt, choix par fil/projet/agent |
| Automatisations | Routines agent ou commande sans LLM, événements simulés, file et parallélisme |
| Système | Modèles/fournisseurs, connexions MCP simulées, mémoire, workspace et réglages |

Les routines de cet aperçu sont quotidiennes. Les événements sont des exemples
éditables, pas un moteur de workflow. Les notifications et la voix ne contactent
aucun service. Les quotas, missions et états d’agents sont des valeurs de démo.
Fichiers et SKILL.md édités ici restent des copies locales, sans effet sur le workspace.

## Vérification
Depuis nora-dev :
`PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/signal/qualify.mjs`
17 vues principales, overlays et contrôles à 320×568 / 360×780 / 768×1024 / 1440×900.
Le test vérifie l’identité des vues, pas seulement l’absence de débordement.
Parcours supplémentaires : agent/modèle/skills, source standard, personnalités et
portée par fil, équipe/skills du projet, routine sans LLM, événements, file,
créations, édition de fichiers, réglages distincts, persistance et texte échappé.
Captures : qualification/ui/signal. Trois planches de quatre écrans :
ensemble.png, pilotage.png et details.png.

## Publication
Root : `python3 design/explorations/signal/deploy.py`.
Nouvelle release statique avec /lab/signal/ seulement ; produit ET Orbite sont
comparés byte pour byte et conservés. Aucun changement Caddy ou service.
Les boards HTML restent des outils locaux, leurs PNG sont publiés (CSP existante).
HTTPS : `node design/explorations/signal/live.mjs --prototype`.
Police Outfit sous OFL, licence incluse ; logo/drone existants et glyphes SVG locaux.
Le guide frontend-design déjà installé a été réutilisé, avec plan et critique avant code.
