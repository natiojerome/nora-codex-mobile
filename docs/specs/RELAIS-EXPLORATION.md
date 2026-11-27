# Relais — le fil comme point d’entrée

Traverse est jugé moyen. Signal reste la piste appréciée à conserver. Nouvelle
proposition distincte : /lab/relais/, navigable pour comparaison, sans intégration
au produit. La différence doit être une architecture d’interaction, pas une palette.

## Plan et direction avant code
Le fil est l’accueil. Conversations/projets/agents deviennent des panneaux de
travail avec retour au même fil ; pas de dashboard d’accueil ni de barre de nav
basse. Le composeur concentre modèle, prompts et configuration du fil ; le corps
reste consacré aux échanges. Un menu overlay compact donne toutes les entrées.
Sur desktop : aperçu du fil à gauche, panneau à droite. Sur téléphone : panneau
presque plein écran, fermeture visible en haut, même identité Nora persistante.
Projets comme répertoire de dossiers, agents comme fiches de mission ; skills en
recettes en liste ; personnalité comme réglage de ton. Compte puis fournisseur,
modèle et personnalité restent accessibles dans une configuration dédiée.

Palette : papier #f3f6f6, encre #102e34, aqua #a9dfe1, miel #f6cf65,
ligne #d3dfe0. Sora pour interface et titres ; échelle compacte 11/13/16/24.
Alignements à gauche, espace pour le pouce et champs lisibles, angles 6px.
Critique préalable : éviter de recréer un menu à onglets ou le roster Traverse ;
le fil doit rester le centre logique, et chaque panneau nomme son retour.
Le drone et le logo existants portent l’aspect fun, sans fausse console technique.

## Contrats et réception
Réutiliser les comportements locaux qualifiés de Prisme dans un stockage isolé.
Aucune API, voix, OAuth, exécution ou validation externe. Identifiants de démo
uniquement, valeurs sensibles effacées avant traitement. Cartouche Prototype.
Contrôles visibles ayant un effet, formulaires en overlay, titre éditable,
conversation et défaut de modèle distincts, icônes de rôles constantes.
28 vues de 320×568 à desktop, menu sans scroll si possible, retour au fil et
état conservé après reload. Qualification dédiée des nouveaux panneaux et accès
au contexte du fil depuis le composeur. Contrôles du dépôt, auto-revue et captures.
Publication atomique isolée, autres pistes et produit conservés byte pour byte.
