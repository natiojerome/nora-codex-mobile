# Aurore v2 — compacité et menu
## Retour utilisateur
Aurore est très appréciée. Conserver le langage visuel lumineux, les matières,
les couleurs et le compositeur. Corriger les en-têtes trop grands, réduire
la dominance des titres, ajouter des sous-titres et revoir le menu.
Explorer encore Nora sans choisir automatiquement un remplacement.

## Contrat de composition avant rendu
Garder la palette Aurore : blanc polaire #f7fbff, encre #14334b, acier #d9e7ef,
bleu #2468dd, cyan #40c9d1 et ambre #ff9d58.
Titres géométriques 18–20 px, sous-titres 14 px, lignes de texte lisibles.
Marge 16 px. En-tête marque cible 44 px ; cibles tactiles principales 44 px.
Sur fil : titre de conversation, dossier en sous-titre ; supprimer le breadcrumb
en double. Contexte/quota/reset sur une ligne courte, pas de jauges géantes.
Groupe supérieur fixe : titre/contexte/recherche/filtres selon la vue.
Compositeur fixe ; seul le contenu défile. Cibles de dessin, pas mesures vérifiées.

Menu proposé en overlay latéral clair : navigation primaire puis outils avec
Nora en deux colonnes compactes, configuration en lignes et compte en pied.
Menu ouvert : masquer ou rendre inertes les commandes du dessous. Focus piégé,
Échap/retour/fermeture accessibles à prévoir. Aucun formulaire invisible en bas.
Sans scroll si la hauteur le permet ; sur petit téléphone/clavier/texte agrandi,
autoriser le scroll interne accessible plutôt que couper les options.

## Alternatives Nora — série 2
Plume, Nymphe, Écho, Aube, Prisme, Méduse : six pistes pour la même Nora,
pas six agents. Les onze autres personnages sont conservés sans métier imposé.
Leurs versions miniatures sont des études raster, pas des icônes vectorielles.
L’avatar orbital dans les écrans reste provisoire.

## Qualification
Images générées par image_gen.imagegen intégré. Aucun code, compte ou agent créé.
Les états fixes ne sont pas testés par l’image ; qualifier 320/360/390 px,
safe areas, clavier, textes longs, contraste, focus et agrandissement avant code.
Les métriques, noms de catalogue et réponses sont des exemples.
Voir [images](INDEX.md) et [prompts](prompts.json).

## Auto-relecture
Deux planches inspectées : six pistes distinctes et quatre vues d’interface.
Titre du fil au-dessus du dossier ; modèles, skills et personnages ont des
icônes distinctes ; composer global/fil séparé ; menu regroupé et fermé par X.
Le statut compact reste dans la région supérieure fixe à implémenter.
Les petites versions des personnages restent détaillées et devront être
simplifiées si une variante est retenue. Aucun test navigateur pour ces images.
