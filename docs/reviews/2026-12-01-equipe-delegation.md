# Équipe de développement et délégation — revue du 1 décembre

Auto-revue d'intégration et deux passes de revue indépendante en lecture seule
par un autre agent. Aucun modèle réel lancé pour la qualification du produit.
Spec : [DELEGATION-EQUIPE-DEV](../specs/DELEGATION-EQUIPE-DEV.md).

## Résultat et frontières

Sept profils pour les personnages existants, dont Iris pour le design ; sept
skills standards et un manifeste portable. Les Markdown sont sources, le catalogue
TypeScript généré est contrôlé en CI. Les personnalisations sont des overrides
par compte, versionnés/CAS dans PostgreSQL avec RLS ; elles ne modifient pas les
fichiers du dépôt ou les comptes des autres utilisateurs. Les profils spécialistes
ne sont pas des profils de connexion. Les skills sélectionnés sont injectés dans
le snapshot de la mission ; pas d'installation implicite de scripts/dépendances.

Nora dispose d'outils dynamiques de catalogue et de délégation via le pont Codex
existant. Les sous-agents natifs Codex restent désactivés : le harness gère ses
propres sous-runs durables, indépendants du fournisseur de texte. Le lot conserve
le snapshot explicite du modèle et les permissions du parent. Les enfants n'ont
ni outils de délégation ni copie implicite des connexions MCP de Nora.

## Constats indépendants et corrections

- Moteur nullable : une mission sans modèle figé pouvait changer de fournisseur
  entre phases. La délégation exige maintenant une sélection explicite.
- Reprise isolée d'un enfant : refus du retry générique ; une nouvelle demande
  passe par Nora. La clôture d'effets incertains reste possible après vérification.
- Ancien parent relancé pendant un nouveau lot du même fil : refus, évitant une
  dépendance circulaire. Un parent waiting relancé conserve une échéance infinity
  jusqu'à ce que tous ses enfants aient terminé.
- Un nouveau message du fil pouvait dépasser la synthèse : sélection de queue
  bloquée derrière le parent actif ; les sessions internes des enfants restent
  éligibles. Promotion de parents bornée à 32 par transaction du verrou global.
- Les guards d'association/suppression ne regardaient que les missions du fil :
  ils incluent maintenant les enfants actifs ou à réconcilier.
- La publication manuelle historique pouvait réinscrire un enfant à la sauvegarde
  malgré le filtre automatique : owner() refuse désormais les sessions internes.
  Tests négatifs lecture/configuration ; aucun fil enfant dans l'enrôlement MCP.
- Les enfants d'un import MCP avaient une autre session : le worker retrouve le
  parent et vérifie la source originale sans confondre son attente avec un conflit.
- Un ancien code ne sait pas ignorer les sessions internes : garde de rollback
  refusant un retour vers une release incompatible quand des délégations existent.

## Parcours et reprise

Le plan enregistré ne lance pas immédiatement les enfants. Le tour Nora se
termine normalement, puis une transaction fenced crée les tâches et libère son
slot. Si le tour échoue après des écritures, l'incertitude est conservée ; on ne
passe pas silencieusement aux enfants. Un plan durable readonly peut être repris
sans replanification. Les résultats bornés sont transmis à une synthèse Nora ;
les messages des spécialistes ne deviennent pas des bulles d'assistant externes.

Annulation du parent propagée aux enfants ; heartbeat/fencing existants pour un
travail en cours. Effets incertains visibles dans le suivi, journal échappé/paginé,
état relu et confirmation humaine avant clôture. Réponse perdue réconciliée par
lecture ; pas de répétition aveugle ni de reprise de l'enfant après synthèse.

## Limites de cette tranche

Un lot de quatre demandes indépendantes au maximum par mission, sans récursion.
Le parent dépend de tous les enfants ; pas encore de DAG arbitraire ou de boucle
illimitée de corrections. Workspace partagé : les tâches sont sérialisées par les
protections existantes, pas de worktrees concurrents implicites. Les autres projets
restent soumis à la capacité globale. Routage économique et budgets par fournisseur
restent un lot séparé. Modèle capable d'appels d'outils nécessaire ; aucune promesse
sur tous les modèles du catalogue OpenRouter. Pas de repli payant ou de choix de
modèle plus cher introduit. Aucun secret privé dans le catalogue portable.

## Validation

Types/frontières, format, build, backend et PostgreSQL dédié ; scénario Worker
complet avec deux phases Nora/deux spécialistes simulés, capacité un, snapshots,
RLS/CAS, annulation et refus de reprise/publication isolées. Les SKILL.md ont été
validés ; le générateur vérifie qu'ils correspondent au runtime. Adapter initial
history/prompt qualifié par le pair RPC simulé, isolation native sans génération.

Une assertion ancienne supposait que quatre claims concurrents obtenaient toujours
deux slots immédiatement. Le verrou est un try-lock : un poll vide est normal.
Le test remplit maintenant les slots restants par polls bornés et contrôle ensuite
le plafond, sans affaiblir l'exclusion workspace ou la capacité globale. Le runner
PostgreSQL utilise TAP pour conserver les diagnostics si une assertion échoue.

Les fixtures UI existantes ont reçu le nouveau endpoint de catalogue ; sans cette
réponse, leur route Agents levait des 404 de fixture. Les skills désélectionnés
ne sont ni annoncés dans le catalogue outil de Nora ni injectés dans les enfants.

Résultats finaux, déploiement et limites : QUALIFICATION.md et
qualification/dev-team. Une qualification simulée ne prouve pas une génération
réussie de chaque fournisseur ou la qualité d'une réponse réelle du designer.
