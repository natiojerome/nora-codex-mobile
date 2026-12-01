# Automatisations : horaires et événements

Statut : première tranche horaire implémentée ; service autonome, MCP stdio et UI.
Contrat et limites : [Tâches récurrentes](../specs/TACHES-RECURRENTES.md).
Les événements/webhooks et compositions avancées ci-dessous restent une cible.

Un service d’automatisation indépendant de Nora/harness et des LLM, supervisé par
systemd, stocke les définitions et les échéances. Un MCP séparé `nora-automations`
permet de les créer, consulter, modifier, suspendre ou lancer manuellement.
Le service continue sans chat ouvert ; le MCP n’est pas l’horloge et n’a pas à
recevoir lui-même tous les événements.

## Déclencheurs et exécution

- Horaire récurrent avec fuseau IANA explicite.
- Webhook authentifié, validé et borné.
- Événement interne typé, par exemple fin de mission.
- Action manuelle depuis Nora ou un autre client MCP autorisé.

Chaque workflow peut combiner scripts autorisés, appels outils/API, étapes
conditionnelles déterministes et missions d’agent. Les paramètres fournisseur,
modèle et budget concernent seulement les étapes agent. Exemples : sauvegarde
sans LLM ; contrôle de disponibilité par script, puis escalade vers un agent
uniquement si une anomalie nécessite un raisonnement.

Le service remet les travaux à une file d’exécution, sans lancer des agents en
contournant la capacité globale. La file actuelle exécute des missions Codex :
il faut ajouter les exécuteurs déterministes et qualifier leurs politiques avant
de prétendre qu’elle prend en charge scripts, outils et workflows génériques.
Un changement de harness conserve les définitions ; un adaptateur d’exécution
reste nécessaire pour chaque moteur réellement utilisé.

## Interface adaptée aux modèles modestes

Outils proposés : `schedule_create`, `event_rule_create`, `automation_list`,
`automation_get`, `automation_update`, `automation_pause`, `automation_run`.
Petits schémas explicites, paramètres typés, identifiants stables et erreurs
corrigeables avec les choix disponibles. Préférer des templates « exécuter un
script », « vérifier puis alerter », « synchroniser » ou « lancer un agent ».
La composition libre avancée n’est pas imposée aux modèles faibles. Le code
gère le temps, les reprises et les quotas ; le modèle fournit l’intention et
les paramètres. Ne pas promettre la fiabilité d’un modèle avant évaluation réelle.

## Contrat de fiabilité à implémenter

- Distinguer définition, version, événement, occurrence, run et tentative.
- Déduplication des événements et création d’occurrence transactionnelle.
- Distribution au moins une fois ; idempotence des effets quand possible et
  réconciliation d’une issue inconnue, sans promesse universelle d’exactement une fois.
- Règles explicites pour retards après panne, chevauchements, heure d’été/hiver,
  expiration des travaux et désactivation d’un déclencheur.
- Quotas et concurrence communs avec les missions manuelles ; ressources bornées
  pour les scripts aussi, sans budget LLM imposé à une tâche déterministe.
- Limites de profondeur, fréquence et causalité pour éviter les boucles d’événements.
- Historique durable, erreurs structurées, annulation et notifications choisies.
- Permissions propres à chaque tâche ; aucun déclenchement ne crée une autorisation.

Les définitions seront versionnées et exportables ; les secrets restent des
références vers un coffre ou des fichiers privés. Les événements sensibles,
corps de webhooks et journaux auront une politique de rétention explicite.


## Première tranche effective
server/app/automations.ts est l'horloge supervisée par nora-automations.service ;
le backend reste dans server/ pendant la transition monorepo. mcps/automations
est un workspace distinct. Occurrences vers la file existante ; script livré
workspace-summary sans LLM, agents readonly avec modèle figé. Pas de scripts
utilisateur, de push ou d'événements dans ce lot. Historique et notifications
locales accessibles depuis /taches. Les références locales nécessitent une
adaptation pour un autre harness.
