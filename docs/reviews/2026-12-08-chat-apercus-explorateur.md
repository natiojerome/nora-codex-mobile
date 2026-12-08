# Auto-revue : aperçu réel et explorateur accessible

Référence lue : /projects/nora/docs/FILES.md, MarkdownImage et FileExplorerPanel.
Le lot b35ba08 ouvrait les images du workspace après un clic et n’exposait pas
d’accès indépendant aux fichiers. L’annonce précédente était donc trop large.
Contrat corrigé : docs/specs/CHAT-APERCUS-ET-EXPLORATEUR.md.

## Correction

Image Markdown locale affichée paresseusement dans la bulle via une route binaire
authentifiée, toucher ouvrant son fichier ; télécharger/réduire/agrandir conservés.
Nom original au téléchargement. Un échec transitoire de chargement bénéficie de
réessais bornés ; un échec persistant garde l’erreur et l’ouverture du fichier.
Les ancres enveloppant une image sont retirées avant ajout des contrôles, afin
d’éviter boutons imbriqués dans des liens et disparition de l’aperçu local.

Action Fichiers déclarée dans le catalogue produit et proposée dans le menu mobile,
la navigation desktop, les ressources et les contrôles du fil. Panneau de fichiers
plein écran mobile/latéral desktop, chemin navigable, actualisation, filtre local,
état vide et choix des workspaces par conversations accessibles avec pagination.
La navigation des fichiers ne déplace ni le fil ni son brouillon.

La route raw réutilise la vérification de session et le broker. Le profil de l’URL
doit correspondre au cookie ; formats actifs uniquement en téléchargement,
inline limité aux images raster, no-store et nosniff, nom encodé. Aucun proxy réseau,
aucun accès arbitraire au disque et aucune modification de droits du worker.

## Qualification

Tests de la route binaire : contenu exact, nom UTF-8, téléchargement, refus d’un
profil périmé sans lecture disque, refus du HTML inline. Suite navigateur dédiée :
aperçu avant clic, réessai après serveur occupé, téléchargement exact, toucher,
accès au menu/desktop/header, filtre/chemin/actualisation/choix dossier et conservation
du fil. Les tests précédents de formulaires, copie et historique sont conservés.
Le serveur de fixture sert aussi le binaire de téléchargement : Chromium ne passe
pas ce téléchargement par l’interception utilisée pour les réponses JSON.

Captures 320/390/768/1440 relues. Tests modèle absents ; la qualification ne revendique
pas de génération réelle par un LLM. Résultats finaux et publication :
docs/QUALIFICATION.md et output/playwright/chat-previews.

## Limites

Explorateur des workspaces autorisés par les conversations du compte, pas du disque
entier. PDF dans le lecteur du navigateur, sans PDF.js intégré ; audio/vidéo et
registre de livrables de l’ancienne application hors de cette correction. Les images
distantes restent des liens. Les limites de lecture du lot précédent restent en
place ; elles ne sont pas présentées comme des limites intrinsèques des fichiers.
Auto-revue uniquement, sans revue indépendante.

## Résultats finaux

122 tests backend réussis, une suite PostgreSQL optionnelle ignorée dans npm test ;
PostgreSQL exécuté séparément sur un conteneur temporaire : 33 vérifications.
Types (647 frontières), format, build (40 routes) et 4 gardes produit réussis.
Suites chat-previews, chat-copy et conversation-import réussies.

Passerelle et frontend publiés, releases précédentes conservées et horloge rétablie.
Vérification réelle sur dev.natio.re avec cookie temporaire et image dans le vrai
workspace : aperçu avant clic, contenu téléchargé exact et nom conservé, toucher
ouvrant le fichier, menu vers vrai dossier, filtre/navigation et copie du texte.
Fil et brouillon conservés ; profil périmé, absence de cookie et texte inline refusés.
Messages synthétiques interceptés seulement pour ne pas modifier une conversation
réelle ; routes de fichiers, binaire et téléchargement réellement raccordées.
Captures 320/390/768/1440 ; fixture supprimée et cookie révoqué. Assets conformes au
build, 74 modules Chrome sans source map morte. Aucun appel LLM ni écriture métier.
Preuves : output/playwright/chat-previews et chat-previews-real.
