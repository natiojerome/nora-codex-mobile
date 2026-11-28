# Auto-revue — Aurore v2 et avatars
## Livré
- Thème Aurore clair, surfaces nacrées, contours cyan, orange vocal, typographie
  compacte et composants de formulaire cohérents.
- En-tête marque et titre fixes ; sous-titre issu du workspace réel (demo =
  espace de test lecture seule), pas de dossier inventé. Recherche et filtres
  projets/prompts hors zone défilante ; sélecteur modèles en overlay avec titre,
  fournisseur, recherche et filtres fixes, résultats seuls défilants.
- Menu regroupé en overlay, clavier/focus/Escape/retour de focus conservés.
  Les destinations non raccordées des images ne sont pas ajoutées.
- Atlas 4×3 de douze avatars, Nora Synthétique ; composant unique utilisé dans
  marque, messages, accueil, onboarding et galerie Personnages. Les métiers ne
  sont pas attribués ; aucune création d’exécutant.
- Compositeur en bas avec micro à droite, texte, joindre et envoyer.
  Entrée globale = ressource conversation créée avant tout envoi, défaut
  indépendant du modèle du fil précédent et brouillon isolé.
- Hauteur bornée au viewport visible, y compris lors de réduction de hauteur.

## Défauts trouvés puis corrigés
Ancien style violet du micro supprimé. Double scroll et plafond historique de
300 px du catalogue supprimés. Ouverture globale tardive ne reprend pas la main
si l’utilisateur a changé de page et ne détruit pas un nouveau brouillon.
Une hauteur de viewport périmée lors d’un changement de taille est bornée
immédiatement par 100dvh. Les anciens labs sont conservés par le déploiement.

## Vérifications
- check, format:check, build : succès.
- npm test : 25 succès, 1 test opt-in ignoré, aucun échec.
- conversations.mjs : modèles/filtres, dictée simulée et brouillon, historique,
  catalogue de300modèles, en-têtes/menu sur cinq tailles, douze régions distinctes,
  entrée globale durable isolée, changement de page pendant sa création.
- station.mjs : 34 routes, absence de maquettes produit/overflow, prompts,
  renommer/copier, idempotence, pièces jointes, menu accessible et logout.
- remote-data.mjs et onboarding.mjs : succès, données de test isolées.
- aurore-live.mjs --read-only : site réellement déployé, empreintes JS/CSS/PNG
  comparées au build, conversation existante, menu, galerie et compositeur à
  320×568,360×648,390×844,768×1024,1440×900 ; zéro appel LLM, zéro écriture métier,
  aucune erreur JS détectée. Session QA opérateur courte révoquée en fin de test.
- Comparaison visuelle manuelle des captures au dessin : header compact,
  conversation en titre, contexte en sous-titre, avatars, formes et dock.

## Limites explicites
Auto-revue, pas revue indépendante. Les captures ne remplacent pas une prise en
main sur le téléphone physique de Jérôme, notamment clavier, dictée matérielle et
performance. La dictée de non-régression utilise un microphone simulé, pas de
nouvel essai de fournisseur. Contexte/quota absents du contrat ne sont pas inventés.
Skills, tons, routines et mémoire dessinés mais sans parcours produit raccordé
ne deviennent pas des boutons factices ; fonctions existantes préservées.
Les portraits sont raster dans un atlas, pas des modèles3D temps réel.
Les contrôles 44 px sont conservés même lorsque les icônes sont compactes.

Preuves : qualification/ui/aurore/live.json, captures dans ce dossier ;
rapports conversations, station, remote-data et onboarding dans qualification/ui.
Déploiement statique atomique : qualification/ui/aurore/deployment.json.
Retour arrière : ancienne release conservée dans le journal opérateur.
