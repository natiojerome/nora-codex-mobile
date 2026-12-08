# Auto-revue : transposition des images et fichiers de Nora

Le périmètre est docs/specs/CHAT-FIDELITE-NORA.md. Auto-revue uniquement.
Référence réellement lue : styles.css (markdown-image-* et file-explorer-*),
MarkdownImage et FileExplorerPanel.tsx de /projects/nora. Les blocs de styles ont
été repris pour leurs dimensions, palette locale, typographie et composition,
puis raccordés aux services et composants TypeScript sans framework de ce produit.

## Différences corrigées

- Carte image bordée de 8 px de rayon, fond neutre, nom tronqué et deux icônes
  télécharger/masquer. Plus de Télécharger/Réduire/Agrandir étalés dans la barre.
  Le repli propose Afficher l’image ; l’image ouvre toujours son fichier au toucher.
- Plafond de référence 62dvh/560px conservé, ajusté par la hauteur du conteneur de
  conversation pour éviter de cacher le portrait derrière le composeur. Repli
  CSS en absence de support des unités de conteneur. Paysage et portrait testés.
- Explorateur : retour/titre Fichiers + Lecture seule/actualiser/fermer, fil d’Ariane
  horizontal, recherche compacte, lignes avec icônes et métadonnées réelles, compteur
  et pied fixes. Panneau plein écran mobile et min(720px,96vw) sur grand écran.
- Aperçus : en-tête fichier et actions copier/télécharger par icônes, image centrée
  sur fond neutre, texte monospace ; pas de seconde carte de chat ni de grand bouton.
- Le retour à la liste restaure filtre et défilement, l’actualisation reste distincte.
  Le filtre actualise le compteur ; les noms longs gardent un titre complet.
- bytes/modifiedAt ajoutés sans casser les anciennes réponses ; absence de donnée
  affichée sans date/taille fictive. lstat des enfants depuis le descripteur déjà
  autorisé, sans suivre les symlinks. Aucun nouveau droit de fichiers.
- Le rendu vocal garde les descriptions d’images malgré le nouveau bouton autour
  de l’aperçu. Le header personnalisé des overlays est réservé au HTML du produit.

## Vérification

122 tests backend réussis, une suite PostgreSQL optionnelle ignorée dans npm test ;
PostgreSQL réel exécuté séparément dans son conteneur temporaire : 33 vérifications.
Types : 647 frontières ; format/build et 4 gardes produit réussis. Suites
chat-faithful, chat-copy et conversation-import réussies, sans appel modèle.

Mesures navigateur : barre image de 41px (minimum CSS de 40px, avec padding/bordure
et boutons de 34px repris de la référence), en-tête 62px, chemin 42px, lignes 64px,
pied 42px, largeur contrôlée. Captures relues sur 320/390/768/1440, deux formats
raster synthétiques, dossier de 27 entrées, noms longs, compteur filtré, repli et
aperçu texte. Les autres parcours de formulaires/copie restent vérifiés.

## Limites conservées

Cette tranche transpose les composants visuels demandés. Elle ne revendique pas
la parité complète du serveur historique : PDF dans le lecteur natif existant,
audio/vidéo et registre de livrables non ajoutés. Les workspaces restent limités
à ceux autorisés par les conversations du compte. Aucun appel LLM ni changement
SQL ou de sandbox. La qualification de publication est consignée dans QUALIFICATION.md.

## Publication vérifiée

Frontend et broker publiés, releases précédentes conservées ; horloge rétablie,
cinq services requis actifs. Vérification du site avec image/texte réels dans un
workspace temporaire, routes de lecture/binaire réelles : image dans la bulle,
téléchargement exact, ouverture et liste à métadonnées, filtre, aperçu texte/copie,
fil/brouillon conservés ; refus de profil périmé, cookie absent et format actif inline.
Messages seulement synthétiques pour ne pas modifier un fil réel. Fixture supprimée,
session de qualification révoquée. Assets comparés au build : 75 modules Chrome,
aucune source map morte. Preuves : output/playwright/chat-faithful et chat-faithful-real.
