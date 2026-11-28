# URLs lisibles et espace desktop Onde

## Constat
Les liens publics utilisent les identifiants de maquette Sxxx dans le hash. Le desktop
est une colonne mobile plafonnée à 920px, sans navigation latérale. Caddy ne fournit
pas encore index.html lors du rechargement d’une route produit.

## Routage
- Chemins lisibles : /, /projets, /projets/:id, /conversations, /conversations/:id,
  /prompts, /agents, /reglages/fournisseurs, /connexions, /runs et /reglages.
- Variantes d’édition et overlays ont leurs chemins propres, gardent leur contexte.
- Les UUID stables identifient la ressource, sans titre modifiable dans l’URL.
- History API, navigation interne sans chargement complet, retour/avance natifs.
- Anciens liens #/Sxxx acceptés puis remplacés sans nouvelle entrée d’historique.
- Liens #access restent à usage unique ; fragment retiré avant échange du ticket.
- Liens externes, téléchargements, onglets et clics modifiés gardent leur comportement natif.
- Fallback Caddy uniquement sur les chemins produit connus ; /ui, assets et labs exclus.
  Une URL d’asset absente doit rester 404 ; routes directes et refresh doivent marcher.

## Desktop
Même palette Onde et police Space, même échelle 4/8/12/16/24. Dès1100px :
sidebar224px persistante groupée, récents réellement chargés, actions existantes.
Le contenu utilise l’espace restant ; lecture centrée et bornée, pas de largeur de texte infinie.
À partir de1440px, contexte du fil240px : fournisseur, modèle, demandes et accès aux options,
uniquement depuis les données chargées. Pas de quotas inventés.
Projets et agents exploitent une grille desktop ; formulaires gardent une largeur raisonnable.
Sous1100px, header/menu mobile et composeur inchangés. Sidebar et contexte ne masquent rien.

## Réception
Liens anciens/nouveaux, refresh profond, historique navigateur, overlays et conservation
identité/draft. Zéro rechargement du document pour navigation ordinaire. Géométrie mobile
et desktop1100/1280/1440/1920, scroll indépendant et lisibilité des longs titres.
Authentification inchangée, aucune migration de données. Tests, revue, publication atomique,
Caddy validé puis rechargé avec sauvegarde. Le serveur et les labs restent disponibles.
