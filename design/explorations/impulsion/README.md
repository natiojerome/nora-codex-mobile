# Impulsion — proposition réalisable, rendue dans le navigateur
Prototype : https://dev.natio.re/lab/impulsion/

Jérôme a rejeté le rendu HTML Aurore : écart avec les images, alignements et
espacements insuffisants. La méthode change : construire le HTML/CSS avant
de présenter les captures. Nora Synthétique et les onze autres portraits restent.

## Rendu
Fond clair, bande d’identité citron, cobalt pour les commandes, orange pour la
voix, formes précises. Space Grotesk auto-hébergée, licence OFL incluse.
En-tête compact, fil au-dessus du dossier ; recherche/filtres hors scroll ;
dock fixe ; menu de commandes regroupé ; silhouettes approuvées.
Une seule zone défilante par écran ou overlay. Cibles messages44px.

## Parcours démontrés
Aujourd’hui, conversation, projets et galerie des12personnages, menu et modèles.
Recherche/filtres locaux, changement de modèle dans la démo, renommage,
brouillon conservé, copie/réutilisation, envoi de démonstration et voix simulée.
Modèle du fil et défaut des nouveaux fils sont distincts dans l’état local.
Pas de stockage de mots de passe, d’accès micro réel, de backend ou d’appel LLM.
Les valeurs de contexte/quota, dates, projets, activités et capacités sont fictives.
Les panneaux d’information des modules restants indiquent leur statut de démo.
Aucun agent créé ni métier permanent attribué. Nora demeure seule interlocutrice.

## Captures du même code
![Quotidien, conversation, projets](../../../qualification/ui/impulsion/board.png)
![Menu, modèles et personnages](../../../qualification/ui/impulsion/board-commandes.png)

Planches assemblées dans le navigateur à partir d’iframes du même index.html.
Sources de présentation board.html/board-commandes.html locales uniquement :
le site public interdit l’embarquement par frame. Les PNG sont publiés.
La proposition n’implique pas que tous les modules métier du harness soient raccordés.

## Preuves
- qualify.mjs : tests à320×568,360×760,390×844,768×1024 et1440×900, titres longs,
  recherche/filtres, overlays, focus, modèle et dictée simulée. Zéro API.
- live.mjs : empreintes des ressources HTTPS comparées aux fichiers locaux,
  police réellement chargée, recherche et menu sur le prototype public.
- Rapports : qualification/ui/impulsion/browser.json et live.json.
- Auto-relecture des captures : correction des intervalles entre les sections de
  l’accueil, des zones tactiles des messages et de la séparation des modèles.
- Pas de validation physique sur le téléphone de Jérôme ni de revue indépendante.

## Publication
deploy.py ajoute uniquement /lab/impulsion/, conserve tous les autres fichiers
bit à bit, anciennes releases disponibles. Aucun changement du produit raccordé,
de Caddy, des comptes ou des données. Commandes à exécuter sur nora-dev :
PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/impulsion/qualify.mjs
Root : python3 design/explorations/impulsion/deploy.py
Puis : node design/explorations/impulsion/live.mjs

## Retour utilisateur — direction rejetée
Jérôme n’aime pas Impulsion et signale encore des défauts d’alignement et
d’espacement. Ne pas utiliser les tests sans overflow comme preuve de qualité
visuelle. Audit mesuré dans qualification/ui/impulsion/geometry-review.json :
à390px, contenu x17 contre entrée x13 ; entrée46px contre micro48px, haut
786contre784. Il faut un axe commun et des hauteurs égales pour cette rangée,
un rythme d’espacement explicite et une relecture artistique distincte.
Aucune correction de palette ne vaut nouvelle direction. Cette piste est rejetée.
