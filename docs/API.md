# API du socle v1

API serveur mono-propriétaire, Bearer obligatoire sauf GET /health. Pas de cookie,
de CORS navigateur ou de compte multi-utilisateur dans ce lot. Le client web/mobile
et son raccordement au service Conversations restent à construire.

| Route | Résultat |
|---|---|
| GET /health | Disponibilité PostgreSQL ; ne certifie pas l'authentification du modèle |
| GET /v1/capabilities | Capacités réellement exposées par ce socle |
| POST /v1/missions | Créer une mission, avec Idempotency-Key UUID obligatoire |
| GET /v1/missions?after=UUID&limit=N | Liste paginée, création décroissante |
| GET /v1/missions/UUID | État, résultat et code d'erreur de la mission |
| GET /v1/missions/UUID/events?after=N&limit=N | Journal durable paginé, pas de flux audio ou SSE |
| POST /v1/missions/UUID/cancel | Annuler une demande en file ou demander l'interruption |
| POST /v1/missions/UUID/retry | Reprise explicite versionnée et idempotente |
| POST /v1/missions/UUID/reconcile | Enregistrer une issue vérifiée sans réexécuter le moteur |

Création :

```json
{
  "workspace": "demo",
  "prompt": "Lis le document et explique son contenu.",
  "policy": "read-only",
  "maxAttempts": 1
}
```

sessionId facultatif continue un fil Nora existant, dans le même workspace.
policy vaut read-only ou workspace-write ; l'installation peut refuser l'écriture.
Le moteur ne peut pas agrandir les droits par le prompt. Une clé déjà utilisée
avec un autre contenu renvoie CONFLICT. Un rejeu identique retourne l'identifiant
initial et l'état courant, sans nouvelle mission ni nouvelle exécution.

États : queued, running, succeeded, failed, cancelled, needs_reconciliation.
Une mission réussie prouve que le moteur a terminé sa réponse, pas qu'un résultat
métier est indépendamment validé. Une tentative est conservée pour chaque exécution.

Une tentative en lecture seule peut être rejouée dans maxAttempts si l'erreur est
transitoire ou son bail expiré. Une tentative susceptible d'avoir écrit passe à
needs_reconciliation après interruption. Elle bloque les autres écritures de son
workspace et toute reprise du même fil, mais permet une inspection en lecture
seule dans un autre fil. Un worker périmé ne peut plus publier ni modifier le checkpoint.

Retry exige Idempotency-Key et :

```json
{"expectedVersion": 4, "resolution": "effects-accounted-for"}
```

resolution safe-replay convient aux échecs sans issue incertaine. En cas d'issue
inconnue, effects-accounted-for est une déclaration de l'opérateur après vérification,
pas une vérification automatique du service. Il faut aussi confirmer l'arrêt des
anciens processus avant de répéter une écriture.

Pour clore sans rejouer, reconcile exige aussi expectedVersion et Idempotency-Key :

```json
{"expectedVersion": 4, "outcome": {"status": "succeeded", "result": "Fichier et contenu vérifiés."}}
```

Ou outcome status cancelled. L'audit conserve cette décision d'opérateur. Les
effets existants ne sont pas effacés par une annulation.

Erreurs publiques : INVALID, NOT_FOUND, CONFLICT, UNSUPPORTED, UNAUTHENTICATED,
ORIGIN_DENIED, BODY_TOO_LARGE, UNAVAILABLE. Les messages bruts du fournisseur,
paramètres SQL, stderr natif et arguments/résultats d'outils ne sont pas journalisés
par cette API. Les prompts et réponses utiles font partie de l'état privé local.

## Limites de routage du profil

- GET /v1/routing-limits : version, plafond quotidien nullable, routes facturées
  autorisées, tentatives lecture seule et borne serveur, départs réservés, reset
  UTC et pauses fournisseur. Compte dérivé du scope authentifié.
- PATCH /v1/routing-limits : expectedVersion, apiAttemptsPerDay (null ou entier
  0–10 000), allowPaidRouting, readOnlyMaxAttempts facultatif (1–3 dans la borne
  serveur). CAS ; route facturée exige un plafond strictement positif.
- PATCH équipe : routing facultatif, inherit / fixed avec EngineSelection / free.
  Pas de modification du modèle du fil ou du défaut de profil.
- Passerelle privée /ui/telemetry?provider=chatgpt : quotas natifs sourcés ;
  indisponibilité explicite pour les fournisseurs sans télémétrie raccordée.

Ces réglages ne sont ni un plafond monétaire, ni un fallback payant automatique.
Spec détaillée : specs/ROUTAGE-QUOTAS-BUDGETS.md.


## Tâches récurrentes (API v1)
Profil dérivé de X-Nora-Profile authentifié ; aucun compte dans les corps métier.
GET /v1/automations ; GET /v1/automations/:id (définition/version et 50 occurrences).
PUT /v1/automations/:id : expectedVersion + definition ; UUID de création stable.
POST /v1/automations/:id/run : corps {}, Idempotency-Key UUID, horaire inchangé.
POST /v1/automation-runs/:id/seen ou /v1/automations/:id/seen : résultat/tout lu.
Passerelle privée /ui avec mêmes suffixes et scope de session contrôlé.

Pause/reprise/archive/restauration via définition complète et CAS. Horaire et
fuseau explicites, lecture seule et action agent fixe ou script catalogue.
Les résultats rejoignent leur conversation ; annulation d'une mission dispatchée
par POST /v1/missions/:id/cancel. Détail : specs/TACHES-RECURRENTES.md.


## Règles événementielles internes (v1)
GET /v1/event-rules et GET /v1/event-rules/:id : règles du scope profil et,
pour le détail, les50 derniers reçus (event CloudEvents, version, statut,
reason, occurrence et statut réel de mission). PUT /v1/event-rules/:id :
{expectedVersion,definition}, CAS, schéma strict et propriétaire imposé.
Définition : voir specs/EVENEMENTS-INTERNES.md. Les passerelles correspondantes
sont /ui/event-rules ; cookie/origine/compte sont vérifiés comme les tâches.
Aucun endpoint POST /events ni injection/replay public. Les tâches acceptent
schedule:null pour les événements ou le lancement manuel. MCP :8 outils.


## Webhooks entrants (v1)
Administration authentifiée : GET /v1/webhooks, GET /v1/webhooks/:id (50 reçus),
PUT /v1/webhooks/:id {expectedVersion,definition}, POST /v1/webhooks/:id/key
{expectedVersion,operationId}. Définition : nom, protocol standard|github,
eventType exact, active/archived. Protocole fixe après création. Génération
uniquement via action humaine, réponse {source,secret} no-store ; jamais en GET
ou outils modèle. Réessayer la même opération en cas de réponse perdue.
Passerelle cookie/origine/compte : mêmes routes sous /ui/webhooks.

POST /hooks/:id est la seule entrée publique. application/json brut32KiB max,
sans compression ; Standard Webhooks ou GitHub sha256 selon la source. Réponse
{receiptId,eventId,duplicate,status},202 nouveau/200 doublon, sans promesse de
succès de tâche.401 signature,400 format,409 pause/conflit d’identité,413 taille,
429 admission/budget (Retry-After),503 indisponibilité. Aucun profil dans l’entrée.
Type inattendu authentifié : reçu ignored sans événement routable.
[Contrat et limites](specs/WEBHOOKS-ENTRANTS.md). Exemples de signature ci-dessous.

Standard : JSON {"type":"monitor.down","resourceId":"srv_12"} ; en-têtes
webhook-id (stable pour chaque événement), webhook-timestamp (secondes Unix
de tentative), webhook-signature = v1, + base64(HMAC-SHA256(clé décodée après
whsec_, id + '.' + timestamp + '.' + corps exact)). Horloge ±5min.
GitHub : URL publique, Content type application/json, secret fourni par Nora,
événements choisis côté GitHub ; filtre Nora ex. issues.opened.
Payload jamais injecté dans un prompt, seuls type et identifiant ressource bornés.


## Notifications et push
GET /v1/notifications?before=seq&unread=true :50/page, compteur non lues, borne
through affichée et next. GET /v1/notifications/:id ; POST /:id/read {} ;
POST /v1/notifications/read {through}. Profil imposé par scope, liens du même
profil seulement. GET/PUT /v1/notifications/preferences, CAS {expectedVersion,value}
avec completed,failed,attention,pushEnabled. Historique préservé ; effets futurs.
Passerelle authentifiée /ui/notifications, cookies/origine/intention de compte.

GET/PUT/DELETE /ui/push/browser ; PUT {expectedVersion,subscription:{endpoint,keys}}
et POST /ui/push/test {operationId}. La passerelle impose son hash/expiration de
session, jamais ceux d'un argument navigateur. GET /ui/push/key : disponibilité et
clé VAPID publique seulement. Les routes API correspondantes exigent Bearer,
scope compte et X-Nora-Browser-Binding ; expiration imposée par la passerelle.
Aucun abonnement/endpoint/clé navigateur en GET ou outil modèle.

Dispatcher : POST /v1/push/outbox/claim {}, /:id/ready {token},
/:id/finish {token,outcome,retryAfter?}, réservés au service sans scope utilisateur,
inaccessibles depuis le navigateur/Caddy. Lease/token, erreurs typées et états
accepted/rejected/skipped/expired. Accepté ne signifie pas affiché sur téléphone.
Voir specs/NOTIFICATIONS-PUSH.md.

## Profils d’agents — 4 décembre

La fiche principale compose les routes existantes de préférences, personnalité installation, moteur et exécution. Le catalogue /v1/team demeure celui des spécialistes ; une opération sur principal ne crée ni ne supprime la coordinatrice.

Les valeurs create/update de /v1/team/operations et les surcharges historiques peuvent inclure executionPolicy : inherit, read-only, workspace-write ou yolo. Champ absent = inherit. Le schéma reste fermé ; un autre mode est refusé. Version attendue, reçu d’opération et RLS restent obligatoires comme précédemment. GET /v1/team fournit le choix résolu pour chaque spécialiste.

Au plan de délégation, le mode effectif est le moins permissif entre la mission parent et ce choix. Le mode, le guide et l’identité sont figés pour les étapes ; modifier ou supprimer un profil ensuite ne change pas un plan préparé. Aucun droit MCP supplémentaire n’est accordé.
