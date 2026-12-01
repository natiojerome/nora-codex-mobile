# Auto-revue — événements internes

Auto-revue de l’implémentation, pas une revue indépendante.
Contrat : ../specs/EVENEMENTS-INTERNES.md.

## Points relus et corrections
- Émission dans la transaction de terminaison : pas de reprise d’échec intermédiaire,
  enfant délégué ou backfill. Armement et émission partagent le même verrou court.
  Comparaison des timestamps en SQL, sans perte des microsecondes PostgreSQL.
- Règles et décisions isolées par compte, CAS et RLS forcée ; outbox, décision,
  occurrence et budget causal dans une transaction. Une cible par racine, plafond
  commun aux branches, cycles/profondeur/cooldown/chevauchement bornés.
- Versions de cible/règle vérifiées avant dispatch ; pause invalide le pending,
  sans prétendre annuler une mission déjà remise à la file.
- Métadonnées sans prompt/réponse source. Aucune injection publique d’événement.
  Modèle et droits viennent de la cible ; pas de repli payant ajouté.
- Défaut précédent corrigé : la documentation promettait des outils readonly aux
  agents automatiques, mais le câblage exposait les5 outils de tâches. Filtrage
  effectif au composeWorker, maintenant testé ; même règle pour les nouveaux outils.
- Interface : overlay, brouillon CAS, réponse perdue réconciliée en lecture,
  garde propriétaire/génération pour les réponses tardives, labels de statut
  d’exécution, aucune heure inventée pour schedule=null. Une indisponibilité
  ne doit pas être présentée comme une liste vide.
- Rollback : garde explicite pour règles/runs événementiels ou tâches sans minuteur
  empêchant un ancien binaire incompatible. Unité d’horloge sous nora-api inchangée.

## Limites conservées
Statuts terminaux seulement, sources exactes, pas de conditions métier ou DAG
libre. Pas de webhooks.10 événements par cycle,50 règles par compte,50 reçus
par détail. Rétention SQL sans purge automatique. La borne20 compte les occurrences
acceptées, pas un coût monétaire ; les budgets fournisseur existants restent actifs.
Une règle ignorée n’est pas rejouée. Pas de transport CloudEvents externe.

## Vérification
Voir ../QUALIFICATION.md et qualification/events. Tests synthétiques agent ;
qualification déployée limitée à des scripts fermés sans appel fournisseur.


Livraison vérifiée :89 backend,30 PG temporaires,22 suites UI, native sans LLM,
7 gardes de compatibilité et4 tests de provision privée ; chaîne réelle sans
moteur et cycle refusé.38 routes×4 formats et61 assets,10 conversations/44
messages identiques au MCP. Sauvegardes privées, migration017 et services actifs.
Aucun défaut bloquant ouvert dans ce périmètre ; limites ci-dessus conservées.
