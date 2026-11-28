# Habitat — atelier orbital vivant

Essaim est apprécié, mais Jérôme demande plus original. Habitat propose une
navigation spatiale : chaque projet possède un petit atelier, les agents leurs
postes et les sous-agents l’établi de leur parent. Signal, Équipage et Tandem
restent explicitement conservés ; Essaim reste disponible pour comparaison.

## Composition proposée
L’atelier est la surface de navigation, pas une image de bienvenue : toucher Lin
ouvre sa mission et son équipe déléguée. Les actions sont aussi accessibles par
les lignes nommées et une Vue liste. Nora garde la coordination ; aucun déplacement
manuel des personnages ou autre gestion de jeu demandée à l’humain. Fil, modèle,
skills, prompt et personnalité restent des outils conventionnels accessibles.
La voix et le clavier de secours ont un destinataire explicite À Nora.

## Livrables et provenance
usage.png : atelier, poste de Lin, conversation, configuration de l’équipe.
connexions.png : projets/ateliers, menu, compte et fournisseur/modèle souhaité.
Images produites par image_gen.imagegen intégré ; références : logo et drone Nora,
portraits Essaim. Prompts et correction de texte dans prompts.json. Seules les
planches finales corrigées sont retenues. Aucune démo ou modification du produit.

## Limites avant implémentation
Maquettes raster, pas de rendu navigateur ni preuve d’exécution d’agent, connexion,
OAuth, MCP, LLM ou voix. Données, fichiers, missions et états sont fictifs.
Les cibles, proportions et densité à 320 px restent à mesurer. Retirer le raccourci
Atelier redondant sur la vue déjà active, vérifier icônes/actions de Prompt et la
portée de la personnalité avant transposition. Les mesures accidentellement
inscrites sur deux boutons ont été retirées des images finales.

Pour téléphone peu puissant, envisager d’abord une scène 2D légère et des zones
d’action nommées, sans supposer WebGL, animation permanente ou rotation. Garder
une liste équivalente accessible, tester clavier/focus, contraste et lisibilité.
L’atelier ne doit pas manger l’espace nécessaire aux informations et actions.
La cohérence visuelle des pièces et personnages entre captures devra être fixée
par des assets réutilisables si cette piste est retenue. Aucun choix final déduit.


## Retour de Jérôme — 28 novembre 2026
Habitat est apprécié mais Jérôme réaffirme que seul Nora reçoit les demandes et
coordonne les autres. Les sélecteurs À Nora et les contrôles normaux de distribution
ou gestion directe d’un spécialiste ne doivent pas être repris. Les images restent
historiques ; la règle canonique est docs/specs/INTERLOCUTRICE-UNIQUE.md.
