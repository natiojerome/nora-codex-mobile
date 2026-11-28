# Circuit — une vue de référence, construite avant capture
Prototype : https://dev.natio.re/lab/circuit/

Jérôme a explicitement demandé un autre univers qu’Aurore après le rejet
d’Impulsion. Cette proposition garde les personnages validés et Nora Synthétique,
avec une composition distincte : bandeau intégré, posts sans bulles et cassette
de commande tactile. Palette claire lavande/framboise/jaune, Oxanium pour le
titre, Space Grotesk pour le texte ; toutes les polices sont auto-hébergées.

## Périmètre
Une conversation et ses panneaux : menu, modèle, renommage, contenu joint,
suivi et personnages. Données, métriques, modèles, messages et dictée simulés.
Aucun micro réel ni compte, LLM ou API. L’équipe conserve ses12prénoms et ses
spécialités à définir, Nora seule interlocutrice. Aucune modification du produit.

## Mesures avant présentation
- Axes extérieurs identiques : header, posts, cassette.
- Axe du titre identique à celui des auteurs et du corps des réponses.
- Champ et micro strictement48px de haut, même coordonnée verticale.
- Contrôles de message44×44px ; titres longs ellipsés.
- Groupe supérieur fixe, contenu seul défilant, menu avec focus piégé/restauré.
- Tests320×568,360×640,390×844,768×1024,1440×900 et390×500.
Preuves numériques : qualification/ui/circuit/browser.json.
La réussite de ces mesures ne préjuge pas de l’appréciation artistique.

![Vue réelle](../../../qualification/ui/circuit/live-conversation-390.png)
[Menu réel](../../../qualification/ui/circuit/live-menu-390.png).

## Validation et limites
Auto-relecture de la capture : mêmes axes de texte, surfaces délimitées, commandes
isolées, niveaux de texte cohérents ; aucune interface générée par imagegen.
Captures du même HTML/CSS que le prototype. Validation HTTPS : ressources
comparées byte pour byte, police chargée et géométrie du composeur contrôlée.
Rapport qualification/ui/circuit/live.json. Pas de test physique sur le téléphone
de Jérôme, ni de validation artistique présumée.
Le reste des écrans n’est pas décliné avant retour sur cette vue.

## Commandes
Sur nora-dev : PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/circuit/qualify.mjs
Root : python3 design/explorations/circuit/deploy.py
Puis : node design/explorations/circuit/live.mjs
Publication limitée à /lab/circuit/, autres fichiers conservés bit à bit,
anciennes releases disponibles pour retour arrière.
