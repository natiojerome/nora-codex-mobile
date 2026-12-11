# Continuer après une interruption

## Demande et référence

Jérôme demande le comportement de /projects/nora, qui retrouve le fil et le tour
engagés. Lecture de worker.ts/recoverInterruptedRuns et codex-app-server.ts :
réattachement au tour existant, recherche par clientUserMessageId et continuation
bornée par les tentatives. La nouvelle app confondait toute permission d'écriture
avec une action externe inconnue et soumettait de nouveau le prompt initial.

## Comportement

Une coupure ordinaire devient une interruption reprenable, avec même mission,
conversation, fichiers et plan. Reprise automatique dans le nombre de tentatives
configuré ; une annulation utilisateur ne redémarre jamais. Épuisement du budget :
arrêt clair et bouton Reprendre, sans questionnaire technique. Les nouveaux envois
utilisent le budget de tentatives déjà configuré sur l'installation, auparavant
masqué par une constante1 du composeur. Les budgets fournisseur restent inchangés.

Adapter le contexte natif : checkpoint identifié par mission et phase (travail /
synthèse), clientUserMessageId durable avant turn/start. Retrouver un tour dont
l'accusé a été perdu ; si terminé, récupérer sa réponse sans nouvelle génération ;
si actif, le suivre ; si interrompu/échoué, commencer une continuation explicite
qui examine les fichiers et les résultats avant toute nouvelle action. Ne jamais
réutiliser le résultat d'une autre mission ou d'une autre phase. Une lecture
native indisponible ne déclenche pas une seconde création à l'aveugle.

Le journal distingue début/fin d'un outil externe avec callId et externalEffects.
Seules les écritures externes sans résultat connu et les ToolOutcomeUnknown
conservent le statut d'issue inconnue. Ce statut ne dépend plus de workspace-write
ou yolo à eux seuls. Les commandes natives peuvent avoir des effets : le modèle
reprend leur contexte et doit observer leur état avant répétition ; aucune
promesse d'exactement une exécution pour un shell arbitraire.

## Contrats

Checkpoint : missionId, phase, clientMessageId facultatifs, format ancien lisible.
Pas de migration SQL. Reprise navigateur versionnée et idempotente via
POST /ui/missions/:id/continue -> retry avec resolution=continue ; compte/origine
et politique actuels vérifiés, pas de changement de modèle ou de permissions.
Les anciens états inconnus peuvent être repris par ce chemin uniquement si leur
journal ne contient pas une véritable écriture externe en attente. Aucun balayage
ni conversion automatique des historiques. Les spécialistes restent pilotés par
leur parent ; pas de reprise isolée exposée à l'utilisateur.

## Réception

Horloge / faux moteur et PostgreSQL dédiés : coupure, redémarrage, lease expirée,
annulation, tentatives épuisées, commande locale, outil externe en attente ou
terminé, RLS, CAS, requête perdue/doublon. Faux RPC : tour terminé sans nouvel
appel modèle, tour actif, tour interrompu, accusé perdu, checkpoint étranger,
changement de phase et transport illisible. UI : Reprendre garde l'ID et le fil,
aucune nouvelle bulle utilisateur, un clic suffit et erreurs claires. Contrôles
ordinaires et auto-revue avant publication ; essai modèle réel séparé et autorisé.

Le checkpoint propre à une mission est relu dans son journal lors des reprises,
avec priorité sur celui de la conversation si un autre message a été exécuté
entre-temps. Il garde ses métadonnées de phase et d’identité après réception du
tour ; un ancien checkpoint reste utilisable comme contexte de continuation.
