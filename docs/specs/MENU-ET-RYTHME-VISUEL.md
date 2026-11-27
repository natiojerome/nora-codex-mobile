# Menu overlay et rythme visuel

Demande du 27 novembre : menu compact superposé, logo à gauche/menu à droite,
révision des paddings, alignements, hiérarchie et séparations de toute l’interface.

## État constaté
Le menu S006 remplace l’écran courant et empile profil, CTA et huit grandes lignes.
Le logo occupe une ligne centrée et le menu la ligne du titre. Les styles hérités
des maquettes et les ajustements produit donnent des marges et tailles hétérogènes.

## Contrat
- Bouton Menu à droite du bandeau, logo Nora à gauche, sur tous les écrans.
- Menu en dialog modal dédié : écran, URL, brouillon et position de défilement
  préservés ; fermeture par bouton, Échap et fond extérieur ; focus restauré.
- Huit destinations fonctionnelles en deux colonnes, deux groupes lisibles ;
  nouvelle conversation et déconnexion explicites ; destination active indiquée.
- Pas de scroll du menu à 320×568 et 360×648 en taille normale. Sur écran très
  court, zoom ou grand texte, autoriser un défilement accessible, sans masquer
  de destination ni réduire les cibles tactiles sous 44 px.
- Ancien lien S006 ouvre le menu sur le QG sans créer une conversation.
- Un menu superposé à un éditeur ne détruit pas ses saisies ; une navigation
  choisie quitte l’éditeur selon le comportement existant des routes.
- Grille d’espacement commune 4/8/12/16/24, marges latérales alignées ; titre
  d’écran distinct des titres de cartes et des légendes ; listes et zones
  d’actions séparées sans ajouter des cartes décoratives à chaque élément.
- Aucun changement de données, d’authentification ou de moteur.

## Réception
Parcours sur conversation remplie et longue, noms longs, projets, Prompts,
fournisseurs, connexions et onboarding ; 320×568, 360×648, tablette et desktop.
Vérifier absence de débordement, cibles, focus, Échap/fond, URL et brouillon,
conservation du scroll et gestion du petit paysage/grand texte. Six suites UI
existantes et contrôles du dépôt avant publication. Captures et auto-revue.
