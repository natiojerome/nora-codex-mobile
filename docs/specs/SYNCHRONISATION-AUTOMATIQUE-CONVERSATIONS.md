# Conversations — sauvegarde automatique MCP

## Décision du 30 novembre 2026
La demande de Jérôme remplace l’opt-in par fil des specs précédentes. Tous les
fils de cette installation doivent être sauvegardés par défaut dans le compte MCP
Conversations connecté, y compris ceux déjà présents à la connexion. La demande
autorise le rattrapage des fils locaux existants vers ce compte. Aucun consentement
supplémentaire par fil. AGENTS.md interdit une migration implicite : ce rattrapage
est désormais explicitement demandé, limité au compte propriétaire connecté.

## Plan
1. Activation/rattrapage durable côté worker, hors navigateur et hors LLM.
2. Outbox par message, compatible avec les opérations de publication déjà en cours.
3. Synchroniser titre/référence projet et exposer l’état de sauvegarde.
4. Une liste de conversations : dédoublonnage par liaison exacte UUID local/MCP,
   sans fusion par titre. Les fils présents uniquement sur MCP restent consultables ;
   leur reprise moteur/import exécutable n’est pas prétendue dans ce lot.
5. Tests unitaires/PG/UI, revue, sauvegarde privée puis déploiement/contrôle réel.

## Contrats et isolation
Le worker lit le binding Conversations du compte installé toutes les deux secondes.
Connexion/reconnexion : inscription idempotente de tous les fils personnels non
liés ailleurs et des fils du même compte projet. Scan léger périodique pour les
nouveaux fils ; pas de dépendance à un onglet ouvert. Une liaison étrangère n’est
jamais réaffectée. Déconnexion : arrêt des émissions sans effacer données ou outbox.
La reconnection réveille les erreurs transitoires, sans ignorer conflits/archives.

Migration additive 008 : automatic par liaison, part user/assistant/exchange/metadata
sur l’outbox et métadonnées désirées. Les opérations exchange historiques gardent
leur UUID/arguments/ordre. Les nouveaux jobs user sauvegardent le texte visible dès
qu’il est persisté, y compris run échoué/annulé. Une réponse finale réussie est
ajoutée ensuite, une fois, sans republier la demande. Pas de génération synthétique
pour remplacer une réponse absente, ni d’export de raisonnement/outils/credentials.
Les pièces jointes binaires ne sont pas téléchargées ni inventées.

Les demandes ambiguës réutilisent leur operationId et leurs arguments. Appels MCP
sérialisés avec fencing/baux existants et backoff. Titre/projet : lecture de version
puis update CAS idempotent, sans modifier un fil auquel un tiers a ajouté des
messages. Les pauses historiques deviennent automatiques une seule fois ; les
nouveaux écrans n’offrent plus de pause/activation par fil. L’absence de connexion
ou un incident reste visible, sans bloquer les conversations locales.

## Réception
Connexion avant/après création, rattrapage > une page, fil vide, demande en cours ou
échouée puis réussite, coupure/reprise sans doublon, compte/projet étranger exclu,
ancienne outbox en vol, renommage/association projet, conflits et archivage distant.
Bibliothèque sans double ligne locale/MCP et sans bouton d’activation. État lisible
sur petit écran. Tests PG en base isolée, essais réseau réels sans génération LLM.
Aucune suppression de données utilisateur pour qualifier. Rapporter les comptes
synchronisés et les incidents, pas seulement l’existence d’une file.


Évolution du 30 novembre : la spec BROUILLONS-ET-SUPPRESSION-CONVERSATIONS.md
remplace la publication des fils sans message par un brouillon invisible/non publié.
Les règles de sauvegarde automatique restent applicables dès le premier envoi.
