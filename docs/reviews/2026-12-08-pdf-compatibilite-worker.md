# Auto-revue : Promise.withResolvers dans le worker PDF

Erreur utilisateur : Uncaught TypeError dans pdf.worker.mjs, Promise.withResolvers
absent. Le correctif précédent était installé dans Window uniquement. Le worker
possède son propre environnement ; le test précédent ne couvrait pas cette frontière.
Contrat : docs/specs/PDF-COMPATIBILITE-WORKER.md. Auto-revue uniquement.

## Correction

Helper standard déplacé dans pdf-compat.ts, partagé avec le lecteur. Le build lit
sa version compilée autonome et l’exécute avant le code du worker PDF.js distribué.
Une implémentation native existante est conservée. Version/protocole du moteur,
licences, CSP et accès fichier inchangés. Pas de worker blob ni de dépendance ajoutée.
Le worker distribué porte une notice explicite pour ce préambule ajouté.

## Régression

Avant correction : le test retire l’API dans Window et au début du vrai script du
worker servi par la fixture ; le canvas ne se rend pas. Même test après correction :
PDF rendu, script worker effectivement demandé, vrai worker actif et API restaurée
vérifiée directement dans son contexte. Le test ne valide donc pas uniquement un
repli fake-worker sur le thread principal. Les pages/zoom, les actions externes et
la libération à la fermeture restent couverts par la suite PDF complète.

Les preuves et la qualification de l’asset réellement publié sont décrites dans
QUALIFICATION.md et output/playwright/pdf-worker-compat. Aucun appel modèle ni
changement d’API, stockage, droits du worker serveur ou sandbox.

## Résultats et publication

Types647frontières, format/build, 122tests backend réussis et1suite optionnelle
ignorée, 4gardes produit. Suite PDF complète réussie avec le nouveau contrôle
windowAndRealWorkerWithoutPromiseWithResolvers. Reproduction négative conservée
comme constat de baseline82938cc, succès après correction et contrôle du contexte réel.

Frontend publié, ancienne release conservée. Qualification sur dev.natio.re avec
vrai PDF privé de8pages et routes de fichiers réellement raccordées. La réponse du
worker publié est préfixée uniquement dans le contexte du navigateur de qualification
pour retirer l’API avant son exécution ; Window est également privé de cette API.
Le worker reste réel/actif et sa fonction restaurée est vérifiée dans son contexte.
Canvas, page2, zoom/fit, ouverture native et téléchargement byte-identique réussissent.
Aucun contournement par un worker blob ni changement de CSP. Assets conformes au build,
84modules publics sans map morte, graphe initial75modules. Fil/brouillon conservés ;
fixture supprimée et cookie temporaire révoqué. Cinq services requis actifs.
Messages seulement synthétiques ; aucune mission créée et aucun appel modèle.
Preuves : output/playwright/pdf-worker-compat et pdf-worker-compat-real.
