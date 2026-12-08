# Compatibilité Promise.withResolvers dans le worker PDF

Erreur remontée : pdf.worker.mjs Uncaught TypeError Promise.withResolvers is not
a function. Le shim précédent ne s’exécutait que dans Window ; un worker possède
son propre environnement. Le test précédent ne supprimait cette API que sur la page.

Correction : partager le helper de compatibilité du lecteur, injecter sa version
compilée au début du worker distribué avant toute instruction PDF.js. Garder la
version PDF.js et le protocole identiques ; aucun assouplissement CSP, worker blob,
nouveau port ou changement d’accès aux fichiers. Helper idempotent : ne pas remplacer
une implémentation native existante.

Réception : reproduire l’absence de Promise.withResolvers dans les deux contextes,
en préfixant le script worker servi par la fixture. Rendu réel, worker réellement
actif (pas de succès obtenu seulement par fake worker), helper présent dans ce worker,
page2/zoom et fermeture sans worker restant. Actions externes/téléchargement conservés.
Types/format/build/tests pertinents, revue et publication frontend réversible puis
vérification du worker publié, y compris avec API volontairement absente.
