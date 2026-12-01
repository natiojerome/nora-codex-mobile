# Tâches récurrentes — première tranche

## État et périmètre
Conception dans architecture/AUTOMATISATIONS.md ; pas de service exécutable au départ.
Livrer un processus horaire indépendant du chat/LLM, un MCP stdio dédié et les vues
Onde. Définitions exportables JSON version 1, compte dérivé de l'authentification,
conversation existante choisie explicitement (donc projet/workspace existants).
Aucune routine utilisateur créée implicitement.

## Contrats et états
Définition versionnée : nom, objectif/prompt, conversation, calendrier structuré
(half_hourly/hourly/daily/weekdays/weekly/monthly), fuseau IANA explicite, heure
ou minute explicite, jour requis selon fréquence, action agent avec modèle/niveau
explicites ou script autorisé workspace-summary. Lecture seule dans cette tranche.
Ni commande shell libre, ni chemin de script fourni par le modèle, ni accès réseau
du script : module livré listant seulement les compteurs du premier niveau,
sans contenu ni parcours de liens. Pas d'installation de dépendance automatique.

Création par UUID idempotent, update CAS, archive réversible par modification
explicite ; historique conservé. Pause ne tue pas une occurrence en cours.
Run manuel par clé d'idempotence, sans changer l'échéance. Même clé/demande = même
occurrence ; réponse perdue se réconcilie en lecture. Un seul run non terminé ou
à réconcilier par tâche. Conversation occupée = attente ; les autres conversations
restent exécutables. Chaque occurrence conserve sa définition/version/action.
Changement de workspace, archive du fil ou tâche suspendue avant dispatch =
occurrence bloquée/skippée sans exécution ; pas de bascule vers le dossier personnel.

Occurrencer transactionnel : échéance + prochaine date et snapshot dans la même
transaction. Après panne, une occurrence rattrapée seulement si retard <=24h,
sinon un historique skipped ; avancer directement après maintenant, aucune rafale.
Heure locale inexistante ignorée ; heure double exécutée à sa première occurrence.
Calendrier, calcul UTC et tests DST indépendants du moteur. Poll toutes les 15s,
travail borné par cycle, nombre de définitions par profil borné à50.
Chevauchement = skipped, pas d'empilement infini. Horaire repris depuis maintenant
après réactivation, jamais réexécution des anciennes échéances.

Dispatch par outbox : ID d'occurrence = clé stable de mission. Création de mission
et rattachement de l'occurrence atomiques. File/capacité/baux/workspace communs.
Le script ne déclenche aucun LLM et ne consomme aucune réservation API. Les runs
agent gardent quotas/budgets/reprises, identité/skills du profil et permissions.
Pas de fallback payant ajouté. Historique joint aux vrais états de mission,
erreurs et résultat ; notifications locales opt-in sous forme de résultats non lus,
sans push ni envoi externe. Annuler utilise l'annulation existante de mission.

## Interface
Entrée Tâches dans le menu, liste compacte, FAB Ajouter, création/édition et
historique en overlay, choix action/calendrier/fuseau/fil et modèle explicites.
Pause/reprise, exécution immédiate, archive confirmée, erreurs dans le dialog,
brouillon conservé en conflit. Résultats accessibles depuis le fil et l'historique.
Pas de valeurs d'heure/fuseau arbitraires enregistrées à l'insu de l'utilisateur.

## Qualification
Tests calendrier DST/fold/gap/mois/minutes, PG temporaire (RLS, CAS, idempotence,
multi-horloge, crash/reprise, retards et chevauchements, quotas, compteurs script),
Worker sans génération et MCP via transport. UI petit écran et desktop, overlays,
états vides/erreurs/draft/reload. Auto-revue, sauvegardes privées, migration additive,
service systemd déployé, audit HTTPS sans run agent réel, GitHub.
Les événements/webhooks, scripts utilisateur, écriture automatique, push, DAG et
migrations entre installations sont des lots ultérieurs.


## Précisions de qualification
Le résultat du script est un texte lisible/copiable et utilisable par la synthèse
vocale ; ses compteurs structurés sont dans script.completed. Le compteur de runs
API ignore ce script. Le modèle d'une tâche ne change jamais le modèle du fil.
Un fil déplacé exige une autre cible ou une nouvelle tâche ; pause/archive restent
possibles après suppression du fil. Les tâches automatiques reçoivent uniquement
les outils de lecture des tâches, sans création récursive de routines.
L'UI expose les 50 dernières occurrences ; l'acquittement global des résultats
reste possible au-delà. Aucun quota de conservation SQL ou push ajouté ici.
