# Nora / Signal — direction alternative complète

Jérôme apprécie Orbite mais demande une autre piste, incluant agents, skills,
personnalités de Nora et les autres fonctions du harness. Orbite doit rester intacte.
Guide frontend-design déjà lu, méthode plan/critique/construction/captures maintenue.

## Parti pris
Console de mission claire, plus tactile et collaborative qu’Orbite. Une équipe
identifiable et le contexte du travail, plutôt qu’un assistant abstrait.
Palette : craie #f7f8f5, blanc #ffffff, encre verte #233c36, cobalt #3558d8,
vert très pâle #edf3ed, citron doux #e4ea99. Orange conservé uniquement dans le logo.
Police : Outfit variable, 400/500/600, corps 15, titres 24/30 ; licence OFL incluse.
Grille 4/8/12/16/24, marges 20 (16 à 320), formes rectangulaires 8/12 ;
le bouton voix forme une commande rectangulaire distincte, pas une orbite orange.

## Structure
Conversation : titre modifiable, métriques discrètes, délégation/personnalité
accessibles, bulles Nora vert pâle et utilisateur blanc avec repère cobalt.
Agents : répertoire, profil, modèle, skills et personnalité, pause et délégation.
Skills : bibliothèque, filtre/recherche, SKILL.md, activation et création.
Personnalités : Focus / Complice / Capitaine, sélection, sliders et prompt éditable.
Projet : objectifs, équipe et fichiers ; agents/skills/personnalité associés.
Automatisations : routines agent ou commande, événements, file et concurrence/reprise.
Mémoire et fichiers : scope, édition locale des exemples, AGENTS.md/SKILL.md lisibles.
Modèles, fournisseurs, connexions, Prompts et voix restent représentés.
Menu : onglets Espace / Nora / Système, quatre destinations au plus par onglet.
Toutes les fonctions ont une place ; aucune grille de douze petites icônes.

## Critique avant construction
Une nouvelle couleur sur les mêmes écrans ne serait pas une alternative suffisante.
Changer réellement les compositions du menu, de l’accueil, des projets et du chat.
Ne pas confondre un agent (rôle/exécutant), un skill (procédure réutilisable) et
une personnalité (façon de communiquer). Icônes différentes et vocabulaire constant.
Pas de statistiques décoratives, texte d’aide uniquement dans les détails utiles.

## Contrat de prototype
Toutes les données et actions sont simulées et persistées localement, sous des
clés Signal distinctes. Aucun backend, MCP, LLM ou microphone réel. Le cartouche
Prototype reste visible. Les limites/plannings affichés ne configurent aucun serveur.
Tester la couverture des vues, les contrôles, la portée projet/conversation, la
sauvegarde, les scopes de modèle, le menu sans scroll 320×568 et les overlays.
Captures 320×568 / 360×780 / tablette / desktop ; planches de 4 écrans.
Publication /lab/signal/ en release statique préservant produit ET Orbite byte pour byte.
