# Auto-revue — MCP locaux d’administration, 13 décembre 2026

Revue effectuée par l’auteur du lot, pas une revue indépendante. Contrat :
[LOCAL-ADMIN-MCP](../specs/LOCAL-ADMIN-MCP.md). Exploitation et restrictions :
[runbook](../architecture/LOCAL-ADMIN-MCP.md).

Le besoin est une capacité de modification réelle via MCP pour le harness et
les modèles. Le lot précédent de visibilité Caddy ne répondait pas à ce besoin.
Ce lot ajoute trois serveurs MCP stdio standards, un journal commun, trois pilotes
natifs/métier et un service privilégié privé, puis les raccorde au catalogue et
aux grants existants. La UI affiche l’état du service, pas seulement la présence
d’un module dans le dépôt. Les anciens prototypes d’observation restent séparés.

Constats corrigés avant publication :

- Un argument invalide pouvait devenir une issue inconnue au niveau SDK avant
  toute exécution : validation JSON Schema injectée depuis l’assemblage applicatif,
  sans dépendance entre modules. Schémas stricts et pas de coercition.
- Un reçu réussi dépendait encore de la disponibilité de la ressource lors du
  rejeu : consultation du reçu durable avant lecture native. Aucun deuxième effet.
- Les reçus persistés sont contrôlés par identité, format, statut et empreintes
  avant utilisation ; une corruption bloque la lecture et les écritures.
- Les sites Caddy sont comparés sémantiquement entre runtime et fichiers : les
  wrappers générés par l’adaptateur au redémarrage ne fabriquent pas une divergence.
  Les UUID de site sont normalisés en minuscules pour produire des fichiers relisibles.
- Les retours arrière repassent par la politique de ports courante ; ils ne
  réintroduisent pas un upstream ou une règle devenu interdit.
- La socket Caddy remplace l’API TCP accessible depuis les processus modèles.
  La migration conserve les applications runtime et ne recharge pas le disque.
- UFW peut mettre à jour une règle équivalente malgré un commentaire différent :
  les ports/plages explicites hors gestion sont désormais réservés, et deux UUID
  ne peuvent pas prendre le même port. Une modification d’action reste en place ;
  une nouvelle combinaison est ajoutée avant retrait de l’ancienne restriction.
  Les copies actives incohérentes nécessitent une réconciliation opérateur.
- Les adresses hôtes IPv4 deviennent /32 ; les UUID et espaces des définitions
  de tâches sont normalisés comme l’API métier. Ces cas passent en natif et SQL.
- Une réponse Unix perdue après effet, ou la perte de persistance du reçu final,
  ne devient plus UNAVAILABLE rejouable : OUTCOME_UNKNOWN atteint le harness.
  Reprise et rejeu testés de bout en bout via SDK, sans deuxième effet.
- Les erreurs de validation d’entrée du SDK, y compris les fuseaux IANA non
  représentables en JSON Schema, restent INVALID sans effet ni diagnostics bruts.
- Le détail d’outil ne prétend plus que seules les lectures sont transmises :
  les écritures sont indiquées avec leur accès et le mode d’exécution.
- Le propriétaire opérateur, le mode read-only, le digest et la version du contrat
  sont vérifiés de nouveau à l’appel. Les spécialistes restent sous opt-in.

Contrôles prépublication : concurrence/CAS, journal avant effet, réponse perdue
avant/après effet/état mixte, reprise après journal pending, corruption, rejeu
divergent, rollback refusé après dérive, profil étranger, mauvais token, second
serveur sur la même socket, SDK stdio réel et schémas injectés. Mutations natives
Caddy/UFW qualifiées en conteneur puis dans une unité systemd avec réseau et
fichiers UFW isolés, sous les protections du service. Tâches via HTTP réel et
PostgreSQL temporaire : création, version, rejeu, isolation, archivage au rollback,
sans occurrence ni modèle réel. Captures UI avec détails remplis à quatre largeurs.
Les résultats finaux et la publication sont consignés dans QUALIFICATION et les
preuves du lot, séparément des assertions prépublication de cette revue.

Limites explicites : uniquement sites/règles gérés, ports applicatifs autorisés,
pas d’activation/reset de pare-feu, pas d’adoption d’une route existante ni de shell
libre. Un succès prouve la configuration observée, pas DNS/certificat public ou
joignabilité réseau. Le rollback des tâches n’annule pas des travaux déjà partis.
Un état partiel inconnu requiert une réconciliation opérateur ; aucun mécanisme
ne répète aveuglément une mutation ou restaure toute la configuration système.
La qualification live utilise lectures/plans, pas un site ou une règle de production
inventé pour le test. Aucun appel de modèle réel, achat, e-mail ou nouvelle CI.

Aucun défaut bloquant restant identifié dans ce périmètre. Qualification d’autres
installations et intégration au bootstrap restent hors de ce lot et nécessitent
leurs propres essais sur hôte temporaire dédié.
