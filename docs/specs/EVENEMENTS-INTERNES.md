# Déclenchements internes — tranche 1

## Périmètre et état initial
Les tâches horaires, le MCP et la file sont raccordés. Ajouter les fins logiques
de mission réussies/échouées/annulées, des règles par profil et leur historique.
Pas de webhook, injection d'événement depuis le modèle, replay manuel, DAG libre,
script arbitraire, nouvelle permission ou fallback payant.

## Contrats
Enveloppe JSON CloudEvents 1.0 (specversion/id/source/type/subject/time/
datacontenttype/data) ; source urn:nora:missions, types nora.mission.succeeded,
nora.mission.failed, nora.mission.cancelled. Data limitée aux IDs source, état,
tentative et causalité ; jamais prompt, réponse, clé ou contenu fichier.
Référence : https://github.com/cloudevents/spec/blob/v1.0.2/cloudevents/spec.md.
Aucune promesse de transport externe ou certification de conformité.

Émission PostgreSQL AFTER UPDATE du statut dans la transaction source, uniquement
après une terminaison logique. Pas d'événement sur échec retenté, attente/synthèse
intermédiaire ou enfant de délégation. Annulations/expiration de bail/réconciliation
passent par le même mécanisme. Aucun rattrapage des anciennes missions à la migration.
Identité dédupliquée mission/version ; root et chemin causal hérités du run source.

Règle UUID/version : nom, source exacte (conversation OU tâche), statut,
tâche cible, délai minimum 60–86400s, active/archivée. Compte imposé par le scope.
Cible en lecture seule, active et non archivée ; tâche schedule=null possible,
mode événements uniquement. Pause d'une tâche bloque aussi ses événements.
Source tâche=cible refusée. Une règle créée/modifiée ne rejoue pas le passé :
seuls événements après son armement, futur au commit, sont considérés.

## Fiabilité
Service horaire existant traite l'outbox d'événements sans LLM, lots bornés.
Événement + décision + occurrence + consommation atomiques sous verrou court.
Un reçu unique événement/règle, au plus une occurrence événement/tâche cible.
Modèle/action/droits du run issus de la cible, pas de l'événement. Snapshot de
version de règle et cible ; pause/édition invalide les occurrences non dispatchées.
Une mission déjà dispatchée ne disparaît pas après pause.

Chemin de tâches visitées : refus de cycle, profondeur max4 ; budget total20 runs
par racine, partagé par les branches et persistant après crash/reprise. Cooldown
par règle, absence de chevauchement de cible, expiration après24h ; refus motivés,
pas de rafale ni retry de décisions ignorées. Aucune capacité supplémentaire.
Contexte agent : métadonnées internes bornées ajoutées à son prompt, aucune sortie
source non fiable recopiée. Les agents automatiques ne créent/modifient pas de règles.

## Interface et MCP
/taches : onglets Horaires/tâches et Règles, FAB contextuel, éditeur et historique
en overlay. Sources/cibles nommées, activation explicite, pause/archive/restauration,
CAS/brouillon et réconciliation d'une réponse perdue. Résultat ou motif d'ignorance
visible. Tâche événements uniquement sans champs heure/fuseau inutiles.
MCP stdio et outils Nora : list/get/put de règles ; aucun outil event_emit.

## Réception
Calendrier existant inchangé ; PG temporaire : atomicité/rollback, déduplication,
concurrence, isolement, règles armées après source, annulation/échec retenté,
pause, cycles et fanout/budget. Worker synthétique sans génération, SDK MCP,
UI remplie petite largeur et desktop, auto-revue. Déploiement sauvegardé,
qualification réelle script→événement→script sans LLM, retrait des fixtures/règles,
contrôle HTTPS, conversations préservées, docs et GitHub.
