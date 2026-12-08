# Lecteur PDF intégré dans les fichiers

Demande : reprendre le lecteur de /projects/nora, en conservant impérativement
l’ouverture dans le lecteur du navigateur et le téléchargement.
Référence : PdfPreview.tsx et les styles pdf-reader-* de cette application.

État : le panneau fichiers dispose déjà du PDF complet, de son URL blob et du
bouton télécharger. Aucun lecteur interne ne rend ses pages.

Plan : PDF.js legacy épinglé, distribué localement avec son worker et ses ressources,
import dynamique uniquement pour un PDF. Rendu d’une page à la fois sur canvas,
page précédente/suivante et numéro, zoom, ajustement à la largeur, état de chargement,
PDF invalide/protégé ou rendu indisponible visible dans le panneau. Le lecteur ne
fait pas exécuter les scripts ou liens du document. Pas de CDN ni d’appel modèle.
Les polices standard et tables CMap sont locales ; moteur sans eval de JavaScript.

Le bouton Ouvrir dans le navigateur et le téléchargement du fichier original restent
dans l’en-tête du fichier, indépendamment du chargement/rendu PDF. Le lecteur ajoute
son accès externe compact comme dans la référence. La fermeture, navigation ou
changement de profil annule le rendu, détruit worker/document et libère les URL.
Aucun contrôle visible sans effet ; pas de lecteur natif vide en secours.

Critères : vrai PDF multipage, rendu canvas non vide, page et zoom fonctionnels,
adaptation au redimensionnement, refus de mot de passe sans faux succès, document
malformé et worker indisponible conservant ouvrir/télécharger ; fermeture rapide
sans apparition tardive ; module/worker absents du chargement ordinaire du chat.
Captures 320/390/768/1440 ; CSP existante conservée si la configuration PDF.js le
permet, toute différence documentée et qualifiée. Tests, auto-revue et publication
réversible puis contrôle sur PDF réel du site, sans nouvelle mission métier.
