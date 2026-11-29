# Auto-revue — autorisation après pause de publication

Constat : GET /ui/sessions/:id/shared ajoutait le champ `authorized`, mais POST
renvoyait seulement la réponse de l’API privée. Après une pause, le frontend
remplaçait donc son état par une réponse sans cette information et pouvait demander
à tort une nouvelle connexion jusqu’au prochain polling.

Correction : même fonction de présentation serveur pour GET et POST. Le champ
vient des services autorisés du compte authentifié ; le client ne le choisit pas.
Le contrôle serveur du consentement et des credentials reste inchangé.

Régression : l’API de passerelle doit conserver `authorized: true` après activation
et pause. Le navigateur doit montrer « Reprendre la publication » immédiatement
après l’état « En pause », sans attendre le polling. L’attente du runner HTTPS a
également été corrigée : un clic ne prouve pas que son POST asynchrone est terminé.
Le premier fil QA a été archivé et ses métadonnées locales retirées.

Validation : TypeScript/frontières, format, build, 49 tests backend, 15 PostgreSQL
isolés et 13 suites navigateur réussis. Vérification HTTPS réelle après déploiement,
pause/reprise/rechargement avec le même UUID distant. Revue par l’auteur, pas une
revue indépendante ; aucun changement des portées, clés ou instructions utilisateur.
