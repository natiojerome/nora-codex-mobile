# Conversations durables

Une conversation est créée au serveur avant son premier message. L’URL canonique est `#/S021?session=<uuid>`. `S122` est exclusivement une action de création : elle reçoit un UUID, effectue un PUT idempotent puis remplace son URL par celle du fil durable. Recharger cette URL ne crée rien.

Le QG reprend la conversation sélectionnée ou mémorisée pour ce compte dans ce navigateur. Sans préférence locale, le dernier fil du serveur est choisi ; un nouveau fil est créé seulement lorsqu’aucun fil n’existe. Les liens de Prompts, pièces jointes et réglages transportent la session. La liste contient aussi les conversations sans message. Un chargement en échec reste une erreur du fil demandé, jamais un nouveau fil vide.

## Ressource HTTP
La passerelle propriétaire expose :
- `PUT /ui/sessions/:id {workspace:"demo"}` : créer ou retrouver la même conversation ; le défaut d’installation est capturé à la création et ne remplace pas le modèle d’une ressource existante.
- `GET /ui/sessions/:id` : id/workspace/title/engine/createdAt/updatedAt.
- `PATCH /ui/sessions/:id {title?,engine?}` : renommer ou choisir provider/model/effort ; catalogue revalidé par la passerelle.
- `GET /ui/sessions?after=` : index récent, fils vides inclus.
- `GET /ui/missions?sessionId=` : messages/étapes du fil, pagination indépendante de la liste globale.

L’API privée utilise les chemins `/v1`. Son PUT accepte aussi une sélection initiale explicite pour les clients serveur. Les requêtes et identifiants sont validés ; la session ne peut pas changer de workspace. La sélection au moment de soumettre une mission est un snapshot immuable. Les mises à jour du modèle d’un fil n’altèrent pas une demande en cours.

La migration 003 ajoute titre, sélection et date de mise à jour sur les sessions existantes ; les anciens fils sont conservés et reprennent leurs métadonnées depuis leurs messages. La création idempotente ne réinitialise jamais un fil existant. Prompts et archives restent locaux à l’appareil ; titre et modèle sont désormais persistés au serveur. La synchronisation vers le service MCP Conversations reste distincte.

## Édition et portée
- Fournisseurs : connexions existantes et ajout/mise à jour d’un accès dans un overlay. Cela ne change pas le défaut par lui-même.
- Défaut : sélection compacte pour les prochaines conversations, sans rejouer nom/fuseau/onboarding.
- Conversation : modèle et effort enregistrés immédiatement dans cette conversation.
- Projets, éléments, autorisation historique et Prompts : édition en overlay, contenu défilant, validation fixe et erreur dans l’overlay. Une création à issue inconnue conserve son reçu et se vérifie dans cet overlay.

Preuves : `qualification/ui/continuity/browser.json`, `qualification/ui/continuity/live.json` et tests PostgreSQL isolés. L’essai réel comporte exactement deux demandes synthétiques via le navigateur et le worker ChatGPT, rechargement, retour QG et second navigateur sans préférences locales. Aucun appel API payant ni modification du modèle par défaut.

## Compatibilité des anciens fils
Les checkpoints sans profil de permissions ne sont jamais repris avec leurs anciennes autorisations. Le worker ouvre un thread natif neuf sous le profil protégé actuel et réinjecte les échanges terminés de la base Nora. La conversation publique garde le même UUID et les mêmes messages. Le contexte restauré est borné à 32 échanges / 64 000 caractères ; une éventuelle limite est indiquée. Le checkpoint reste marqué `recoveryPending` jusqu’à l’accusé de réception du démarrage, afin qu’une interruption ne perde pas la restauration. Les profils nommés incompatibles restent refusés.

L’essai `qualification/native/legacy-continuity.json` a supprimé uniquement la métadonnée de compatibilité du fil synthétique créé pour la qualification, puis vérifié un nouveau vrai tour ChatGPT : même conversation, nouveau thread natif protégé, deux échanges réinjectés et code retenu restitué. La configuration et le sandbox natifs n’ont pas été affaiblis. Les anciens fils de l’utilisateur ne sont migrés que lors de leur prochaine demande.
