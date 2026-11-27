# Nora — Orbite / exploration interactive

## Brief utilisateur
Refaire une direction cohérente, claire, amusante sans être enfantine ; téléphone
petit ; fond clair ; logo et drone conservés ; vrais contrôles custom, moins de
texte visible ; menu qui ne ressemble pas à un tableau d’administration.
Ce prototype est isolé de l’application et utilise uniquement des données de démo.

## Recherche et méthode
Guide frontend-design d’Anthropic installé et lu ; approche plan / critique /
construction / capture. Catalogue Nora vérifié : skill découvert et activé.
Sources primaires :
- https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- https://www.nngroup.com/articles/progressive-disclosure/
- https://www.radix-ui.com/primitives/docs/components/select
Le guide sera disponible dans le catalogue des prochains tours ; lu ici directement.
Radix sert de référence d’interaction, pas de dépendance React ajoutée au produit.

## Direction
Le détail distinctif est une commande vocale qui ressemble à un petit module
orbital : disque orange, traversé par une mince trajectoire. Tout le reste est
calme : surfaces neutres, typographie géométrique et listes sans cadres répétés.
Couleurs : porcelaine #f5f6f8, blanc #ffffff, encre #242938, secondaire #747b8b,
orange signal #ed632e, bleu froid #dfe8f3. Un seul accent fort : orange.
Typographie : Space Grotesk (source Google Fonts, licence OFL embarquée), une
famille, 14/16/22/30 px, poids 400/500/600/700. Métadonnées sans police mono.
Alignement : grille de 4 px, gouttières 20 px (16 sur 320), une ligne de référence
pour les libellés et valeurs. Rayons 6/12, ronds réservés à l’audio et aux états.

## Composition
Conversation : logo + menu / titre modifiable / message / composeur vocal.
Le choix du modèle est dans la barre du composeur ; les métriques restent à part
sur une ligne, les détails et resets apparaissent au toucher.
Menu : une seule colonne, trois destinations prioritaires, outils secondaires
plus petits séparés par de l’espace. Pas de tableau à deux colonnes, pas de CTA.
Projets et conversations : listes lisibles, filtre segmenté et FAB de création.
Modèle : recherche, filtres rapides, liste de choix, réflexion segmentée et appliquer.
Formulaires : deux champs essentiels ; options secondaires repliées ; labels courts.

## Critique avant construction
Rejeté : dégradés lilas/bleu, contours sur chaque élément, chiffres décoratifs,
« assistant personnel » en sous-titre, cartes statistiques, explications permanentes.
La typographie reste géométrique sans transformer l’app en landing page. Le drone
reste un repère de Nora, pas une illustration géante. Les labels d’accessibilité
et erreurs ne disparaissent pas avec la réduction du texte.

## Périmètre et réception
Prototype cliquable : conversation, QG, fils, projets, Prompts, fournisseurs,
connexions, menu, modèle/recherche/filtres, création, renommage et switches.
Tous les changements sont locaux au navigateur du prototype. Aucune clé, compte,
API ou donnée de l’installation n’est utilisé. Micro illustratif explicitement simulé.
Vérifier 320×568, 360×780, 768×1024 et desktop ; aucune requête /ui, overflow,
overlap, saisie au clavier et Escape, états de composants. Capturer un ensemble
cohérent avant de proposer sa transposition dans le produit.
Publication possible sous /lab/orbite/ dans une nouvelle release statique,
assets produit conservés byte pour byte, rollback par l’ancienne release.
