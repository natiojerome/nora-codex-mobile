# Auto-revue du lecteur PDF intégré

Référence : PdfPreview.tsx et les styles pdf-reader-* de /projects/nora.
Contrat : docs/specs/LECTEUR-PDF-INTEGRE.md. Auto-revue, sans revue indépendante.

## Livré

PDF.js6.5.438 épinglé, build legacy et worker locaux avec licences, ressources de
polices/CMap et profils de couleur. Import dynamique du lecteur puis du moteur,
uniquement après ouverture d’un PDF ; aucune dépendance React ajoutée. Pas de CDN.
Rendu d’une page à la fois, précédent/suivant, compteur, zoom et ajustement à la
largeur, redimensionnement suivi. Couche texte sélectionnable pour les PDF textuels.

Ouvrir le PDF dans le navigateur et Télécharger restent dans l’en-tête du fichier,
même si moteur, worker ou document échouent. Le fichier original n’est pas transformé.
Le document n’exécute pas ses scripts et aucune couche d’actions/annotations active
n’est ajoutée. CSP conservée, moteur configuré sans WASM pour son contexte strict ;
les décodages exotiques dépendant de WASM peuvent nécessiter le lecteur externe.

## Constats corrigés

- Fermeture native du dialog/Échap : diffusion de la libération d’overlay, afin que
  le worker PDF, ses observateurs et URL blob soient détruits même sans bouton Fermer.
- Rendus sérialisés et annulés en cas de navigation/zoom/fermeture ; aucune page
  tardive ne remplace un nouveau fichier. Une seule page et sa couche texte à la fois.
- PDF.js6 legacy requiert encore Promise.withResolvers : helper standard installé
  seulement si absent, testé dans un contexte où cette fonction n’existe plus.
- Le worker reçoit une copie des octets, pour conserver intact le téléchargement
  du fichier déjà chargé dans le panneau. Le PDF natif et le téléchargement sont
  indépendants de l’état du renderer et visibles en cas d’erreur.
- MIME .mjs explicitement servi dans les fixtures ; distribution statique en production.
  Les commentaires sourceMappingURL des deux modules vendus sont retirés au build.

## Qualification

Vrai PDF de référence de8pages : canvas non vide, changement de page, zoom, ajustement,
resize et captures320/390/768/1440. PDF texte minimal : couche de sélection présente.
PDF malformé et PDF protégé généré pour le test : erreurs visibles, actions externes
présentes. Moteur/worker inaccessibles : erreur isolée, chat toujours utilisable.
Fermeture rapide et Échap : aucun worker restant, fil/brouillon conservés. Graphe
initial sans lecteur/moteur PDF ; worker effectivement distinct lors du rendu.
Aucun appel LLM ni nouvelle permission d’accès aux fichiers. Voir QUALIFICATION.md
pour les résultats et le contrôle de publication sur un fichier réel du site.

## Résultats finaux et publication

npm ci réussi depuis le lockfile, audit npm sans vulnérabilité signalée. Types
647frontières, format/build (40routes), 122tests backend réussis et1suite optionnelle
ignorée, 4gardes produit. Suites pdf-reader, chat-faithful et chat-copy réussies.
Aucun port, stockage ou contrat API modifié : pas de nouvelle qualification PostgreSQL
nécessaire pour ce lot frontend. Tests du moteur et du worker inaccessibles distincts.

Frontend publié, ancienne release conservée. Smoke du site sur fichier PDF réel
et routes de fichiers réellement raccordées :8pages, canvas, page2, zoom/fit,
captures320/390/768/1440, ouverture native et téléchargement byte-identique. Retour
vers texte/copie, fil et brouillon conservés. Messages synthétiques pour ne pas créer
de mission réelle. Fixture supprimée, session de qualification révoquée.
75modules dans le graphe initial du navigateur ; lecteur et moteur PDF hors de ce
graphe. Assets comparés au build, 83modules publics .js/.mjs sans source map morte.
Cinq services requis actifs. Aucun appel modèle ni modification de CSP/sandbox.
Preuves : output/playwright/pdf-reader et pdf-reader-real.

API vérifiée avec la documentation Mozilla et les types du package épinglé :
https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib.html.
