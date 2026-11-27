# Nora / Orbite

Exploration de design interactive, distincte de l’application raccordée.
Le cartouche Prototype est permanent ; données et actions sont simulées,
stockées uniquement sous la clé locale `nora-orbite-lab-v1`.
Aucun appel /ui, compte, MCP ou modèle. La voix est une simulation explicite.

## Parcours
- Conversation et titre modifiable ; fil et modèle conservés localement.
- Accueil vocal, liste de conversations, projets, Prompts, modèles et connexions.
- Menu à une colonne, priorité visuelle aux trois destinations usuelles.
- Sélecteur fournisseur/modèle personnalisé, recherche, filtres et réflexion.
- Modèle par défaut distinct du fil courant, annulation sans changer le fil.
- Filtres segmentés, switches, champs custom, création par FAB et overlays.

## Intentions et sources
Voir BRIEF.md. Skill frontend-design d’Anthropic installé, lu et découvert
par inventory, avec une identité typographique Space Grotesk. Licence de la police
incluse dans site/assets/OFL.txt ; logo/drone déjà validés réutilisés.

## Vérifier et publier
Depuis nora-dev :
`PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/orbite/qualify.mjs`
Captures et rapport dans qualification/ui/orbite, ensemble.png rendu en navigateur.
Le premier rendu a révélé une fin de contrôle coupée à 320×568 : composition
compactée, test explicite de visibilité de toute la réflexion au-dessus du footer.
Contrôle supplémentaire : focus clavier, switches, persistance, création, séparation
des fils et du défaut général, absence d’API et CSP.

Publication root : `python3 design/explorations/orbite/deploy.py`.
Copie une nouvelle release statique, ajoute seulement /lab/orbite/, vérifie
l’identité de tous les fichiers produit et active le symlink atomiquement.
Aucune configuration Caddy ni service modifié. L’ancienne release est conservée.
Le board HTML reste local (CSP frame-ancestors none du site), seul son PNG est publié.
Essai sur le site : `node design/explorations/orbite/live.mjs --prototype`.

Cette exploration n’est pas une nouvelle certification des fonctions de Nora.
L’application existante conserve son comportement ; aucune transposition visuelle
n’y est présentée comme approuvée à ce stade.
