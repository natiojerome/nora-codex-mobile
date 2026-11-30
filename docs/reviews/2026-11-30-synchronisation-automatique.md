# Auto-revue — sauvegarde automatique des conversations

Auto-revue du diff, des contrats MCP et des captures, pas une revue indépendante.
La demande explicite du 30 novembre autorise le rattrapage de tous les fils locaux
vers le compte Conversations connecté et remplace l’opt-in par fil.

## Choix et invariants
- Worker indépendant du navigateur et du LLM ; découverte à la connexion puis
  toutes les 10 s, file sérialisée (250 ms entre opérations actives, 2 s au repos).
- Inscription SQL idempotente, pas de liaison étrangère réaffectée. Le compte vient
  du binding privé et le gateway ne permet pas de le fournir depuis le navigateur.
- Outbox par demande/réponse ; demandes en cours/échouées conservées sans réponse
  inventée. Les anciennes étapes exchange gardent leurs UUID/arguments et continuent.
- Accusé perdu : reçu relu avec la même opération, pas de nouvelle conversation.
  Titres/projets : lecture/version puis CAS, changement distant/archives respectés.
- Connexion directe : clé Conversations provisionnée dans la session portail déjà
  authentifiée, même identité, secret uniquement côté serveur. Clé existante gardée.
- Liste unique, dédoublonnage par identifiant exact et redirection vers le fil
  local lié. Les fils uniquement distants restent consultables en lecture seule.
  Import/reprise exécutable inter-harness restent à livrer ; aucune promesse contraire.
- Interface Sauvegarde en consultation, pas de pause/consentement fil par fil.
  La connexion au service et les erreurs réelles sont visibles.

## Validation
66 tests backend passent, un groupe PG sauté par npm test ; 20 tests PostgreSQL
réellement exécutés en base jetable, avec rattrapage de 35 fils, compte étranger,
fil vide, demande échouée/en cours, réponse perdue, ancien protocole, renommage et
réponse ultérieure sans doublon. Les 14 suites UI passent sur le lot (Projet rejouée
seule après une reconstruction concurrente du bundle pendant la première série),
puis Sauvegarde et Données rejouées sur les derniers libellés/filtres.
Capture du modal Sauvegarde à 320 px relue. Check/format/build et syntaxe Python
qualifiés. L’absence de dépendance à la page est testée sur le contrôleur worker.

## Livraison et limites
Migration 008 additive, sauvegarde SQL privée avant déploiement API/worker/gateway.
Worker déployé séparément des brokers voix/moteur, avec rollback qui n’exécute pas
une ancienne version incompatible sur une nouvelle outbox en attente.
Les pièces jointes binaires, journaux d’outils et raisonnements cachés ne sont pas
exportés séparément. Les dates locales restent intactes ; les dates MCP sont les
dates de publication. Une suppression/archive distante n’est jamais annulée pour
faire croire à une sauvegarde réussie.

Contrôle réel après publication : 14 conversations locales rattrapées, 22 messages
utilisateur et 22 réponses (44 messages) comparés au MCP, identiques et sans doublon.
Tous les titres et références projet vérifiés, aucune génération modèle. Préflight :
clé Conversations déjà valide, zéro activation/outbox avant ce lot. Migration 008
et déploiement API/gateway/worker/assets vérifiés, sauvegarde privée préalable.
Le contrôle a révélé une attente inutile après un fil vide : le claim scanne
maintenant jusqu’à 32 fils inactifs avant de rendre la main ; test PG dédié passé,
66 backend/20 PG rejoués, worker redéployé sans changer les brokers moteur/voix.
Audit HTTPS des 37 routes sur quatre formats réussi, assets conformes, contrôle UI
sans écriture métier et session QA révoquée. Services sains. Les essais sur petit
écran sont des émulations Chromium, sans prétendre à un téléphone physique.
