# Navigation sobre, FAB et titres

Demande du 27 novembre : composants trop arrondis, barre basse et menu incohérents,
créations en FAB, renommage de conversation visible.

## Contrat et plan
1. Remplacer les rayons dispersés par trois valeurs produit : contrôles 4 px,
   surfaces 8 px, overlays/FAB 10 px. Exceptions : switches et indicateurs ronds.
2. Barre basse compacte QG / Conversations / Projets, icône et libellé alignés
   horizontalement. Activité reste uniquement dans les accès secondaires.
3. Menu modal sans gros bouton de création et sans grille de cartes : deux
   colonnes de liens sobres, groupes alignés, état actif discret. Conserver
   fermeture, focus, huit destinations et absence de scroll à 320×568.
4. Un FAB de création sur QG, liste Conversations, liste Projets et Prompts.
   Formulaires toujours en overlay. Aucun FAB sur un formulaire ou devant le
   composeur d’un fil. Nouvelle conversation accessible depuis sa liste.
5. Stylo Renommer toujours visible à droite du titre du fil ; overlay avec
   titre prérempli, sauvegarde serveur, erreurs visibles, nom conservé au reload
   et depuis un autre navigateur. Ne pas écraser un fil différent au retour.
6. Aligner les gouttières, icônes, lignes de menu, champs et actions sur la
   même grille ; réserver le bas des listes pour le FAB et les longues listes.

## Réception
Tester création via FAB de projet/conversation/prompt, renommage après reload et
second navigateur, retour des réglages, échec réseau avec saisie conservée,
nom long, menu au clavier et en paysage, absence de recouvrement dernière ligne,
320×568 / 360×648 / tablette / desktop. Revue du diff et captures avant publication.
Aucune modification de stockage ou d’authentification. Sauvegarde statique par
release précédente et activation atomique. Les décisions antérieures sur les
tuiles arrondies et le CTA plein large sont remplacées par ce contrat.
