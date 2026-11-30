# Lisibilité et prompts en modal — 30 novembre 2026

## Intention et plan
Conserver Onde et la voix. 1) Définir les parcours modaux et la typographie.
2) Adapter les composants. 3) Tester avec textes et identifiants longs, relire le
code et les captures. 4) Déployer les assets, qualifier le site et sauvegarder.

## En-tête et permissions
Le bouton de mode d'exécution du fil devient une icône seule : œil pour lecture,
dossier avec écriture pour workspace, éclair pour YOLO. Libellé accessible et tooltip donnent
le mode effectif ; la couleur complète l'icône sans être la seule information.
Le clic garde le même sélecteur et la même persistance. Aucun changement backend.

## Bibliothèque de prompts
Tous les accès ouvrent un dialog au-dessus de la vue courante. Recherche et onglets
restent fixes, liste scrollable, création et édition dans le même modal. Retour
interne de l'éditeur vers la bibliothèque ; fermeture revient à l'origine sans
perdre le fil, son scroll, son brouillon ou le brouillon global. Insertion revient
au composeur approprié. Les URLs existantes restent des entrées directes valides,
avec un fond QG/conversation et un retour sûr ; aucune nouvelle conversation à
l'ouverture. Navigation browser/Escape, portée du prompt et CRUD restent testés.

## Typographie et bulles
Texte principal 16 px, interfaces et descriptions 14–16 px, métadonnées 12 px au
minimum. Grands textes : 18 px, contrôles lisibles et mise en page adaptée. Contraste
secondaire renforcé. Ne pas réduire les textes pour faire rentrer les informations.
Avatar réservé à l'en-tête ; contenu et footer prennent toutes les colonnes de la
bulle. Date et heure lisibles, commandes copier/relancer accessibles au doigt.
Footer sans scroll horizontal ni vertical : retour à la ligne des groupes,
identifiant modèle long repliable et valeurs complètes conservées en tooltip.
Tokens compacts français : k/m/md/bn selon notation compacte, 1 décimale au plus,
arrondi de seuil et valeurs exactes accessibles. Pas de tokens inventés si absents.

## Réception
Géométrie à 320/390/768/1440 px et grandes polices. Noms et modèles longs, milliers,
millions, milliards, réponse présente et vide. Footer entièrement mesurable sans
scroll. Prompts : ouverture depuis chat/réglages/menu, édition/retour/fermeture,
rechargement/direct URL, insertion, activation, suppression, recherche et brouillons.
Check/format/build/backend ; suites UI adaptées aux nouveaux contrats, auto-revue,
contrôle HTTPS sans modifier les préférences ou messages réels. Voix inchangée.
