# Données MCP dans Nora : première tranche

## Disponible

Le compte MCP propriétaire fournit les accès. La passerelle utilise un client
MCP officiel Streamable HTTP 2.4.0, sur les URL fixes du serveur enregistré.
Le navigateur ne reçoit ni clé MCP, ni cookie portail, ni URL de proxy arbitraire.
L’identité découle de la session propriétaire ; aucun userId venant d’une requête
ou du modèle ne choisit un autre compte.

Projets : recherche, filtre d’état, pagination par curseur opaque, fiche,
prochaine action, critères/preuves, modification et archivage/réouverture.
Objectifs, tâches, blocages et décisions se créent et se modifient dans la fiche.
Le MCP impose ses règles métier, les versions et ses preuves de fin.
Les statistiques viennent du service ; une liste paginée n’est jamais présentée
comme exhaustive tant que son curseur reste présent. Pas de pourcentage inventé.

Les créations conservent operationId et la demande exacte dans sessionStorage
jusqu’à confirmation. Après une réponse perdue ou un rechargement, Vérifier la
création rejoue le même reçu. Une modification exige expectedVersion ; après
une issue inconnue ou un conflit, actualiser et relire avant de modifier.
Le client MCP ne rejoue jamais automatiquement une écriture.

## Conversations : connexion et lecture séparées

Connexions permet d’autoriser Conversations dans Nora. Cette extension exige le
mot de passe du même compte MCP et un consentement explicite. La session portail
est transitoire ; le mot de passe est vidé et n’est pas stocké. Le portail émet
une clé dédiée étiquetée Nora conversations et l’UUID d’installation, sans
renouveler Mémoire/Projets/Coffre. Le client nora-mcps historique et Heart ne
sont pas modifiés. Cette clé indépendante est révocable dans les clés du portail. Le serveur émet
une clé de service, sans restriction technique lecture seule ; le consentement
porte sur cet accès. La passerelle Nora n’expose actuellement que des lectures.

Les installations version1 restent lisibles : services.conversations est
facultatif. Sans accès, une explication remplace la liste ; pas de succès simulé.
Un accès Conversations révoqué peut être rétabli après nouvelle authentification
explicite ; les autres accès sont préservés. Une panne réseau n’est pas traitée
comme une demande de renouvellement de clé.

Une fois autorisé, Conversations affiche les fils MCP et leurs messages en
lecture seule, avec pagination throughSequence stable, dates et copie.
Les textes sont échappés et traités comme des données. Un fil MCP n’est pas
utilisé comme session moteur locale. Les nouveaux échanges Nora restent dans
PostgreSQL local : synchronisation, baux/tours distants et reprise dans le moteur
constituent la prochaine tranche. Aucun import des anciens fils Heart.

La création de clé du portail n’a pas de reçu idempotent : en cas de réponse
perdue, l’interface signale une issue non confirmée et ne la rejoue pas seule.
Une clé orpheline peut alors être visible dans le portail ; vérifier les accès
avant une nouvelle autorisation. La suppression/récupération automatique n’est
pas annoncée. Un compte valide différent ne peut jamais remplacer le propriétaire.

## Modules et routes

- server/contracts/remote-data.ts : port des données et erreurs publiques.
- server/modules/mcp-connections/data/client.ts : client MCP, découverte, appels bornés,
  URL fixes, refus des redirections, délais et erreurs sans credential.
- server/interfaces/http/remote-data.ts : intentions HTTP strictes et versions.
- server/modules/accounts : lecture privée des accès et consentement Conversations.
- apps/web/src/remote-data.ts : parcours Projets, Connexions et historique partagé.

Routes privées : /ui/data/status, /ui/data/conversations/connect, /ui/projects,
 /ui/projects/:id, /ui/projects/:id/items, /ui/project-items/:id,
 /ui/shared-conversations et /ui/shared-conversations/:id/messages.
Les mutations exigent l’origine exacte Nora. Le navigateur ne choisit ni outil
arbitraire, ni hôte, ni credential. Aucun outil MCP n’est encore donné au LLM.

## Correction de la première discussion

L’API existante crée une session lorsqu’un premier envoi ne fournit pas sessionId.
L’interface générait auparavant un UUID local puis le déclarait comme session
existante : cela produisait NOT_FOUND. Elle marque maintenant ses identifiants
temporaires, les omet au premier envoi et rattache les Prompts locaux au véritable
UUID reçu. Un rejeu du même premier envoi retrouve le même reçu et la même session.
Un identifiant de session existante inconnu n’est pas silencieusement remplacé.

## Qualification et limites

24 tests backend/MCP/auth/moteur passent, plus 10 contrôles PostgreSQL isolés.
Le navigateur teste à 320×568 puis vérifie les projets à 360×648, tablette et
ordinateur : création perdue/rejouée après rechargement, conflit de version et
formulaire conservé, objectif, mot de passe effacé, texte historique échappé et
premier message avec portée du Prompt conservée. Preuves : qualification/ui/remote-data.

Le vrai compte a passé une lecture et un CRUD sur un projet clairement
synthétique ensuite archivé, sans modifier de projet existant. Les sauvegardes
MCP existantes étaient actives et leur dernière exécution réussie lors du contrôle ;
cela ne certifie pas qu’une donnée créée après ce backup est déjà sauvegardée.
La restauration ciblée et la sauvegarde locale chiffrée du harness restent à qualifier.

Une vraie réponse ChatGPT avec le fournisseur choisi (gpt-6.1-sol, medium) est
vérifiée dans la file locale : qualification/native/selected-engine.json.
Le test ne mesure pas le coût, les quotas ou le nombre de reprises HTTP internes.

Restent : association projet↔workspace local, écriture/synchronisation des nouveaux
fils/messages dans Conversations avec baux et réconciliation, utilisation des
outils par le LLM, Prompts synchronisés, voix, automatisations et délégation.
Les projets MCP sont des données métier réelles ; leur fiche ne prétend pas créer
déjà un workspace. Les demandes générales locales restent dans l’espace de test.

## Mémoire — tranche du 28 novembre

La route /memoire et les outils de lecture Memory sont désormais implémentés,
sans changer le service de stockage distant. Voir docs/specs/MEMOIRE-MCP.md pour
les endpoints, permissions, provenance, révisions et issues inconnues. Les
personnalités restent des fichiers locaux et snapshots de mission ; les souvenirs
restent des données MCP non fiables, jamais des instructions de personnalité.
L'historique Conversations reste en lecture seule, sans synchronisation implicite.

## Publication des conversations — 29 novembre

L’option « Copie partagée » d’un fil publie ses échanges réussis et terminés,
après autorisation du service Conversations et consentement par fil. La liaison
et les requêtes en attente sont durables dans le runtime local ; données finales
sur le MCP Conversations indépendant du moteur. Pas de persona/instructions
natives, événements d’outil ou raisonnement caché exportés. Les dates MCP sont les
dates de publication ; les originaux locaux restent intacts. Pause conservatrice,
conflits de séquence arrêtés sans fusion. Reprise d’un autre harness à intégrer
séparément. Contrat : docs/specs/PUBLICATION-CONVERSATIONS-MCP.md.
