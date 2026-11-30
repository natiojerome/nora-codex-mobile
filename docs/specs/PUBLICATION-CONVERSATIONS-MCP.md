# Publication durable des conversations MCP

> Le 30 novembre, la synchronisation automatique remplace l’activation par fil.
> Référence courante : SYNCHRONISATION-AUTOMATIQUE-CONVERSATIONS.md.
> Les validations historiques ci-dessous restent conservées.

## Tranche et limites

Première tranche de continuité : copie partagée des échanges **réussis et terminés**
d'un fil local, uniquement après activation explicite dans ses options. Les fils,
modèles, workspaces et l'exécution locale conservent leur identité. Aucun import,
reprise distante, fusion bidirectionnelle ou migration globale revendiqué ici.
La reprise depuis un autre harness est le jalon suivant. Les baux MCP ci-dessous
protègent la publication d'une réponse déjà calculée, pas l'exécution du LLM.

## Parcours Onde

Options du fil → overlay « Copie partagée ». Explication du contenu envoyé,
connexion Conversations via le parcours existant (réauthentification même compte,
clé dédiée), activation avec consentement explicite. État réel : local, en attente,
partagé, en pause, accès à rétablir ou incident. Nombre d'échanges publiés, dernière
publication, lien vers la copie MCP, pause/reprise. Aucun formulaire sous la page.
Aucune clé/mot de passe dans le navigateur ou les preuves. La pause conserve les
messages déjà copiés ; une requête réseau déjà partie peut encore terminer.
Les échanges sont publiés dans l’ordre des succès disponibles ; un ancien essai
réussi plus tard peut donc être publié après un échange plus récent. Les dates
MCP sont celles de publication ; les dates locales restent dans Nora.
Le titre et la référence projet sont ceux de l'activation, sans renommage distant
implicite ni déplacement de workspace.

## Architecture et persistance

Port SharedConversations et application de publication indépendante du SDK/SQL.
Adaptateur PostgreSQL : liaison unique fil/compte/UUID distant, outbox persistante,
requête MCP et operationId figés avant émission, bail local avec token de fencing.
Une opération de publication à la fois sur toute l'installation, distincte des slots
LLM. Le worker existant exécute une boucle légère sans appeler de modèle ; pas de
nouvelle dépendance ou service Ubuntu. Migration additive 006 et grants explicites.
La passerelle dérive le compte de la session, jamais d'un champ du navigateur.
Le worker vérifie ce même compte avant chaque émission de credentials dédiés.

Une transaction prépare l'outbox depuis les missions persistées, indépendamment
d'une notification en mémoire. Aucune mission réussie ne peut être oubliée après
un crash entre sa fin et la préparation de l'outbox. Aucun événement, raisonnement
caché, instruction native/personnalité ou résultat d’outil publié séparément. Texte utilisateur
visible (displayPrompt, sinon prompt historique) et résultat final uniquement ;
les pièces jointes ne sont pas téléchargées/copiées implicitement. Un ancien
texte visible sans displayPrompt peut déjà inclure des prompts composés ou du
texte de pièces jointes ; aucun contenu caché supplémentaire n’est chargé. L'utilisateur
reste responsable des secrets présents dans ses propres messages visibles.

## Protocole de reprise

Création du fil avec operationId, puis pour chaque échange : append user,
turn_start (bail court 120s), turn_finish avec réponse assistant completed. Les
arguments et UUID de chaque étape sont persistés, puis réutilisés exactement en
cas de réponse perdue. Pas de nouvel UUID sur un timeout ou une issue inconnue.
Le reçu décrit le résultat initial ; il ne promet pas un bail encore actif.
Un finish explicitement refusé LEASE_EXPIRED peut préparer un nouveau turn_start
et un nouveau finish ; le message user n'est pas renvoyé. Si un finish a déjà
réussi, son reçu est relu avant toute décision de nouveau bail. Aucun replay LLM.

Les séquences doivent suivre celles de cette copie : un apport d'un autre client
interrompt les publications suivantes avec un incident explicite, sans écrasement
ni résurrection de fil. Une arrivée concurrente peut être détectée après notre
append immuable ; celui-ci n'est pas supprimé et aucune fusion n'est inventée.
Pause/compte changé/fil archivé/erreur invalide arrêtent la progression. Les erreurs
réseau/auth conservent l'étape et réessaient avec délai, sans boucler à vide.
Une requête JSON supérieure à 3,5 Mo est arrêtée avant envoi sans troncature ;
un refus HTTP 413 est définitif, pas une issue inconnue.
Aucune recréation automatique si le fil distant est absent ou inaccessible.

## Réception

Tests unitaires étapes, timeouts/reçus, expiration et erreurs bornées. Tests PostgreSQL
réels : refus du mauvais compte, unicité, génération durable, exclusivité globale,
lease/fencing, reprise avec les mêmes arguments, pause et droits SQL. Transport
SDK éprouvé, aucun proxy MCP arbitraire. Tests navigateur : overlay compact 320px,
consentement, liaison persistante, erreurs, pause et accès vers copie partagée.
Contrôles habituels, revue documentée et déploiement avec sauvegarde SQL/rollback.
La clé Conversations manque actuellement sur l'installation : qualification réseau
réelle en écriture soumise à son autorisation dans l'interface, jamais simulée avec
une clé d'un autre service. Tests synthétiques n'appellent aucun modèle.
