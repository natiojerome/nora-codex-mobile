# Chat : médias, fichiers du workspace et lecture vocale

État établi : Markdown assaini et copies ciblées livrés. Images locales sans
visionneuse ; chemins disque neutralisés ; voix lisant le Markdown brut.

Périmètre : conserver Onde, ajouter Agrandir/Réduire et téléchargement aux images,
explorer les dossiers et ouvrir les fichiers cités depuis le chat ; voix projetée
sur le texte et les libellés des formulaires. Images externes restent des liens.
Aucun appel modèle ni écriture de fichier.

Contrat : GET /ui/sessions/:id/files?path=… via passerelle authentifiée, session API
scopée au profil et broker Unix existant vérifiant le workspace du profil. La session serveur détermine le workspace, jamais le navigateur.
Réponse JSON dossier (500 entrées max, 2000 noms examinés max) ou fichier (base64, 8Mio max, MIME borné).
Chemins absolus limités à la racine réelle du workspace ; chemins relatifs permis.
Refus traversées, liens symboliques, fichiers spéciaux, liens physiques et noms
cachés/secrets usuels. Lecture bornée par des descripteurs sans suivi de liens.
Deux lectures simultanées maximum au broker ; la troisième reçoit FILE_BUSY/429.
Les erreurs restent dans le dialog ; retour au dossier parent, réessai et
copie du chemin. Aucun proxy URL ni rendu HTML actif. PDF ouvert/téléchargé par
le navigateur ; textes aperçus échappés ; autres formats téléchargeables.

Images : contrôles locaux accessibles, taille adaptée ou réelle avec défilement,
repli dans le fil, erreur visible et possibilité de réessayer. Téléchargement
uniquement pour une source locale validée ou une image raster data.
Les fichiers du workspace sont chargés à la demande ; pas de préchargement disque.
Les liens des imports sans session locale restent inertes avec chemin lisible.

Voix : texte dérivé du même rendu assaini, sans boutons ni JSON nora-ui ; titres,
paragraphes, listes, tableaux et libellés/options de formulaire conservés.
Ne pas prononcer les URLs ni les commandes ; signaler un bloc code disponible.

Plan : port de lecture + adaptateur disque et contrôle session ; passerelle ;
module médias et projection vocale ; tests sécurité/API/PostgreSQL et navigateur ;
auto-revue, qualification puis publication réversible.
Réception : confinement réel, profil étranger/401/origine refusés, 404/413 visibles,
images et PDF téléchargeables, voix sans syntaxe, géométrie320/390/768/1440,
préservation du fil/brouillon et aucun appel modèle.
