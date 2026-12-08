# Auto-revue — gestionnaire PJ fidèle à Nora

## Référence et périmètre relus
Référence lue dans /projects/nora : AttachmentManager.tsx et bloc CSS associé.
Contrat : docs/specs/GESTIONNAIRE-PJ-REFERENCE-NORA.md. Transposition DOM sans React
ni dépendance supplémentaire. Le projet de référence n’a pas été modifié.

## Implémentation
Dialog natif plein écran sous 680 px, panneau droit de 520 px au-dessus. Palette et
police locales de la référence, en-tête 62 px avec trombone/titre/compte, lignes 62 px,
miniatures 42 px, type de fichier, nom tronqué avec titre complet et petite taille.
Corbeille 36 px, actions Ajouter/Terminer de 42 px ancrées en pied. Liste seule défilante,
notes discrètes, état vide, erreurs, réservation et transfert/préparation visibles.
Les aperçus par nom/miniature restent raccordés au lecteur image/PDF existant.
Transfert structuré par fil/profil pour rendre le nom et le pourcentage sans parser
un texte d’interface ; la progression du composeur existante reste conservée.
Croix, Terminer, Échap et clic extérieur desktop conservent le fil et son brouillon.

Les règles de dépôt/persistance, restrictions de retrait, plafonds, API et stockage
ne sont pas modifiés. Les anciens plafonds 5/25 Mo de la référence ne sont pas repris.
Styles strictement limités au gestionnaire : aucun changement des en-têtes mobiles,
de l’explorateur ni de l’affichage des pièces jointes déjà envoyées.

## Qualification
Captures vides et remplies 320/390/768/1440 relues, avec miniature, nom long et réponse
visible en fond sur desktop. Géométrie vérifiée : plein écran mobile, largeur 520 px,
lignes 62 px. Liste 20 fichiers avec en-tête et pied immobiles lors du défilement.
Transfert affiché, fermeture/réouverture pendant upload, réponse de bloc perdue,
rechargement, réservation avec corbeille désactivée, refus de taille, retrait,
historique, téléchargement exact, aperçus PDF et image réussis. Fermetures testées
après apparition réelle du dialog et retour URL attendu, sans masquer les courses
d’une navigation asynchrone par des clics forcés.
Types/677 frontières, format/build,128 tests backend réussis/une suite PostgreSQL
optionnelle ignorée, quatre gardes produit. Pas de nouveau test PostgreSQL requis :
aucun changement API/stockage. Aucun appel modèle ni CI GitHub ajouté.
Auto-revue uniquement, aucune revue indépendante revendiquée.
Preuves : output/playwright/attachment-manager.

## Publication et vérification réelle
Frontend publié atomiquement, sans redémarrage de service. Hashes des assets
modifiés égaux au build, 76 modules publics sans map morte. Contrôles visuels sur
les assets HTTPS avec API de fixture. Dans ce montage, le navigateur annule le
téléchargement intercepté : ce résultat n’est pas utilisé comme preuve fonctionnelle.
Vérification complémentaire sans interception sur le vrai service : uploads,
rechargement des cinq PJ, aperçus PDF et Word, téléchargements navigateur PDF et
CSV réussis. Fichiers retirés, conversation de test supprimée via API et cookie
révoqué ; aucun envoi LLM. Cinq services actifs. Preuves distinctes :
output/playwright/attachment-manager-live et attachment-manager-real.
