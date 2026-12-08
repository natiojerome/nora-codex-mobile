# Aperçus intégrés et accès à l’explorateur

Correction du lot précédent : les images du workspace étaient de simples boutons,
et aucun accès indépendant à l’explorateur n’était présent. La référence réelle
est /projects/nora/docs/FILES.md et ses composants MarkdownImage/FileExplorerPanel.

Livrer les aperçus raster locaux dans le fil, chargés paresseusement via une route
binaire authentifiée. Toucher une image ouvre son fichier dans l’explorateur.
Barre compacte : télécharger avec nom original, réduire/réafficher, agrandir.
Les liens d’images enveloppantes ne doivent pas créer de contrôles imbriqués.

Ajouter Fichiers au manifeste d’actions contextuelles, menu mobile, navigation
desktop et contrôles du fil. Explorateur visible : panneau latéral sur grand
écran, plein écran mobile, fil d’Ariane, retour dossier, actualisation, filtre,
état vide/erreur, fichiers/dossiers activables sans lien fourni par le modèle.
Hors conversation : choix parmi les workspaces des conversations accessibles,
pagination explicite, sans créer de fil. Explorer ne change pas la conversation.

GET /ui/sessions/:id/files/raw?path=…&profile=…[&download=true] utilise le même
contrôle de session/profil/broker que la lecture JSON. Le profil dans l’URL doit
correspondre au cookie courant, pour refuser une URL d’aperçu d’un ancien compte.
Inline réservé aux images raster, autres formats seulement en téléchargement.
Réponse no-store/nosniff, nom encodé et aucune redirection vers un chemin disque.
Les plafonds existants sont conservés dans cette correction, sans nouvelle limite.
Pas de proxy réseau ni accès à une autre racine que les workspaces autorisés.

Réception : vraie image de workspace visible avant tout clic, toucher ouvrant
l’explorateur, téléchargement exact, accès Fichiers sur mobile/desktop sans lien,
filtre et fil d’Ariane fonctionnels, profils/session invalides refusés, 320/390/
768/1440 sans débordement. Tests API, PostgreSQL isolé et navigateur, auto-revue,
publication réversible et vérification sur fichiers réels temporaires.
