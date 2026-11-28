# Identités v3 — fonds transparents
La transparence est une exigence explicite de Jérôme. Nora Synthétique et les
onze autres identités sont conservées ; aucune spécialité ou nouveau rôle assigné.

## Fichiers utilisables
- avatars.png : atlas PNG RGBA 1448×1086,4 colonnes×3 lignes, fonds réellement
  transparents. Copié dans apps/web/assets et dans la nouvelle exploration Onde.
- icons/*.svg : douze pictogrammes 32×32 sans fond, silhouettes distinctes et
  attribut fill=none. La couleur peut être pilotée par un masque CSS ou SVG inline.
- avatars.svg : version intermédiaire éditable du masque, pas nécessaire au runtime.
- prompts.json : prompts imagegen intégrés utilisés pour préparer les sources.

Ordre : Nora, Lin, Atlas, Iris / Milo, Oscar, Léa, Sacha /
Alma, Jules, Zoé, Adam. Les anciens prototypes restent des références historiques.

## Construction et vérification
Les premiers détourages automatiques ont laissé des résidus. Deux sources
imagegen sont conservées : foreground-cutout.png (couleur+alpha) et
source-chroma.png (silhouette sur vert, fichier intermédiaire opaque à ne pas
utiliser dans l’interface). Le masque SVG natif élimine les résidus sans teinter
la couleur du portrait ; l’export navigateur produit le PNG final. Ce n’est pas
une simple transparence CSS appliquée à un rectangle blanc. Les contours sont
légèrement resserrés ; auto-relecture à 34/72 px sur fonds colorés.
export.mjs relit le SVG et produit le PNG sans modification de tableaux de pixels.

Le test navigateur contrôle les24 échantillons de bord (alpha 0), les 12 centres
(alpha 255), et les 12 icônes vectorielles (coins transparents et tracés présents).
Preuve : qualification/ui/onde/browser.json ; planche :
qualification/ui/onde/transparent-assets-390.png.
Les supports colorés de cette planche sont des fonds CSS distincts des assets.
Les PNG/SVG n’ont pas de fond de thème intégré.
