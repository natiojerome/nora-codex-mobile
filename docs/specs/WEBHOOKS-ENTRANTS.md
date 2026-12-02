# Webhooks entrants — tranche 1

## Périmètre
Entrée externe HTTPS vers les événements/règles/tâches existants, sans nouvelle
permission ni appel LLM pendant la qualification. Protocoles Standard Webhooks
v1 HMAC-SHA256 et GitHub sha256. Aucun branchement à un compte externe implicite,
pas de requête sortante ni de URL à visiter, pas de script/commande du payload.

## Sources et secrets
Source par profil : id/version, nom, protocole, type exact autorisé, active/archivée.
Création inactive. Signature unique par source et génération, dérivée par HMAC
d'une clé maître locale privée dédiée à l'API ; aucune clé brute dans SQL, les
outils modèle, Git ou les logs. Action humaine « Générer/remplacer la clé » via
overlay, operationId stable et CAS ; réponse perdue retentable avec le même ID.
La clé ne s'affiche que dans ce dialogue, sans stockage navigateur. Rotation
immédiate sans grâce, source mise en pause et pending invalidé ; réactivation explicite.
Perdre la clé maître rend les signatures inutilisables ; sauvegarde privée requise.

## Réception
POST /hooks/:id uniquement, Caddy vers API loopback, aucune autre API exposée.
Aucun cookie, compte ou jeton API reçu ne choisit le propriétaire : celui-ci vient
de la source identifiée. Raw body32KiB max, application/json sans compression.
Vérifier la signature avant parsing. Standard : webhook-id, webhook-timestamp
±5min et webhook-signature v1,base64, octets exacts id.timestamp.body.
GitHub : X-Hub-Signature-256 HMAC raw et X-GitHub-Delivery ; le protocole ne signe
pas l'ID/header type et n'inclut pas d'horodatage. Déduplication complémentaire par
empreinte du corps pour empêcher un replay avec ID modifié ; deux corps GitHub
strictement identiques ne déclenchent qu'une fois pour cette source.
Références : https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
et https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries.

Standard : JSON {type,resourceId?}, schéma strict ; GitHub : type issu de
X-GitHub-Event + action JSON (ex. issues.opened), resourceId limité à issue.number
ou payload.id. Type exact configuré ; ping et autre type validé ignorés avec reçu.
Payload jamais conservé ni fourni au modèle ; seulement type/id ressource bornés,
empreinte et IDs de réception. Aucun titre/corps de ticket transmis dans cette tranche.
L'authentification GitHub ne signe pas le header type : action JSON signée et filtre
d'événement constituent un routage, jamais une autorisation supplémentaire.

## Durabilité et bornes
Réception et outbox en une transaction, unicité source/ID ; même ID autre corps409.
202 après commit signifie réception, pas succès de tâche. Doublon200 avec même ID
événement. Source en pause refusée (409), invalide/inconnue401 générique, format400,
trop grand413, surcharge429 avec Retry-After ; pas de corps/secret dans les erreurs.
RLS, sources max20/profil ; ingress max60/min/source et1000 réceptions/jour/profil
avec compteurs SQL atomiques, limite globale avant DB et connexions HTTP bornées.
Les refus non authentifiés ne créent aucun journal SQL. Historique50 réceptions.
Budget stocké et pas de replay manuel ; conservation SQL sans purge dans ce lot.
Règles source webhook, état reçu (succeeded interne), armement futur, cooldown et
toutes limites de chaîne existantes. Pause/rotation source invalide le pending.
L'horloge existante remet les occurrences dans la file, puis événement de fin
habituel avec racine héritée. Aucune exécution directe dans la requête HTTP.

## UI/outils et réception
/taches : onglet Webhooks, FAB, éditeur/historique/clé en overlays compacts,
URL copiable et code d'intégration documenté, activation explicite.
Règles : source webhook nommée. MCP et outils Nora peuvent lire les sources et
reçus, jamais obtenir une clé ; administration et génération par session humaine.
Tests signature/octets/rotation/replay, HTTP public isolé/proxy, quotas/concurrence,
CAS/RLS/outbox/pause/reprise, UI réponses perdues/profils/320..1440. Auto-revue,
sauvegardes, déploiement, POST HTTPS signé→script fermé sans LLM, fixtures retirées,
conversations conservées et GitHub. Pas de garantie anti-DDoS réseau.
