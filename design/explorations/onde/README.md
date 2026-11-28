# Onde — nouvelle proposition
Prototype : https://dev.natio.re/lab/onde/

Circuit a reçu un retour positif sur le purisme et la géométrie, pas sur sa
direction générale. Onde conserve ces qualités et propose une interface plus
douce : brume claire, lagon, abricot, surfaces sans encadrement noir, portraits
détourés. Le fil et le plan d’un même projet sont reliés par des onglets fixes.
Nora reste l’unique interlocutrice ; la répartition affichée est contextuelle.

## Vue et interactions
Conversation, Plan, modèle du fil, menu, renommage, contenu joint et personnages.
Le plan et ses cases à cocher sont locaux ; aucune opération métier n’est lancée.
Toutes les données/métriques/modèles/voix sont des simulations explicites.
La dictée de démonstration n’ouvre pas le micro.
Aucun écran généré par imagegen : les captures proviennent de ce HTML/CSS.
Les portraits détourés utilisent imagegen puis un export natif, les icônes sont SVG.

## Transparence
Le PNG courant et les nouveaux pictogrammes viennent de design/identite-v3.
Leurs fonds sont transparents. La planche assets.html affiche les douze portraits
et les douze icônes sur trois supports CSS pour contrôler les contours.
Le fichier source-chroma.png est uniquement un intermédiaire de construction.

## Qualité mesurée
- Six tailles/hauteurs, de320×568 à1440×900 et faible hauteur390×500.
- Axes communs des auteurs/réponses/titre ; containers alignés, saisie/micro48 px
  et mêmes positions verticales ; zones de message44 px.
- En-tête et onglets fixes, scroll du contenu, overlays, focus piégé/restauré,
  brouillon conservé, titre long, modèles et état local du plan.
- PNG :24 points de bord alpha 0 et12 centres alpha 255.
-12 icônes SVG : coins transparents, tracés présents.
- Test HTTPS : empreintes comparées aux fichiers locaux, polices chargées,
  composeur et onglets testés ; zéro API.
Preuves : qualification/ui/onde/browser.json et live.json.
Auto-revue et captures, pas de revue indépendante ni de prise en main physique.
La réussite des tests ne vaut pas validation esthétique.

## Publication
deploy.py ne remplace que /lab/onde/, conserve le produit et tous les autres
prototypes bit à bit. La mise à jour séparée du produit ne concerne que son atlas
d’avatars transparents, sans modification de thème ni de comportement.
PNG nouveau qualifié par check/build/format et tests unitaires.
Aucune nouvelle direction considérée comme approuvée.

![Conversation](../../../qualification/ui/onde/live-conversation-390.png)
![Plan](../../../qualification/ui/onde/live-plan-390.png)
[Transparence](../../../qualification/ui/onde/transparent-assets-390.png).
