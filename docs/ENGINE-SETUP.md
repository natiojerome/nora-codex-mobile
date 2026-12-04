# Configuration initiale du moteur Codex

Le compte MCP donne accès aux données. Le fournisseur donne accès au LLM.
Ces deux connexions sont distinctes. Le QG et l’envoi d’une demande ne sont plus
présentés comme prêts à la seule validation du compte MCP.

## Parcours

Compte MCP → fournisseur → authentification → modèle et effort → nom et fuseau
→ confirmation → QG. Fournisseurs gère ensuite les connexions. La fiche de l’agent principal dans Agents permet de changer le modèle par défaut et son mode d’exécution. Le choix porte actuellement sur le modèle par défaut de
profil ; le modèle propre au fil et les routes par spécialiste sont indépendants.

- ChatGPT : compte et abonnement reconnus par le Codex natif. Nora démarre
  account/login/start avec chatgptDeviceCode ; l’utilisateur autorise sur le
  domaine officiel OpenAI puis Nora suit la notification de connexion.
  Le mot de passe ChatGPT n’est jamais collecté. L’ouverture OpenAI est
  nécessaire au consentement du fournisseur, contrairement au compte MCP
  dont les formulaires restent intégrés. Selon le compte/workspace, le
  device flow peut devoir être activé chez OpenAI.
- OpenAI API : clé vérifiée sur le service officiel, facturation séparée de
  ChatGPT ; la clé API est maintenant isolée dans un fournisseur natif distinct et préserve la connexion ChatGPT.
- OpenRouter : clé vérifiée et catalogue fournisseur avec prix/capacités.
  Les filtres gratuit/outils et tris prix/contexte sont disponibles. La présence au catalogue ne prouve pas qu’un modèle fonctionne
  avec tous les outils de Codex. Aucun fallback payant automatique.

La liste ChatGPT/OpenAI et les efforts viennent de model/list du Codex installé,
pas d’une liste de noms figée. Sauvegarder une configuration vérifie connexion
et appartenance au catalogue, sans lancer de génération ni promettre des quotas.

## Modules et stockage

Contrat sans dépendance : server/contracts/engine-setup.ts. L’adaptateur
server/modules/engines/codex/setup.ts gère les opérations natives et les
catalogues HTTPS fixes. Le service server/app/engine-setup.ts supervise cet
adaptateur, sans exposer de shell ou d’URL arbitraire.

La passerelle nora-web appelle uniquement le socket Unix privé
/run/nora-engine-setup/control.sock, groupe nora-web et mode 0660. Les routes
/ui/engine sont réservées au propriétaire MCP connecté ; chaque mutation exige
l’origine Nora. Le service privilégié n’expose que status/models/login/cancel/key/save.
Son enfant Codex utilise UID/GID nora-engine, jamais root.

Le profil typé/versionné est /etc/nora/engine/runtime.json. Les clés API sont
dans des fichiers voisins privés 0600, parent root 0700 ; écriture atomique.
Le cache OAuth natif reste dans CODEX_HOME, privé au moteur. Le navigateur ne
reçoit aucun token, clé persistée ou loginId privé ; seules URL et code temporaires
nécessaires à l’autorisation sont affichés. Aucun credential n’est dans Git.

Le worker relit le profil avant chaque exécution. Il choisit réellement
provider/model/effort et rejette la reprise d’un fil sous un autre fournisseur.
Les anciennes conversations sans profil de permissions doivent démarrer un
nouveau fil : pas de reprise silencieuse avec une protection différente.

## Protection et concurrence

Les changements de connexion/profil sont refusés si la file contient des demandes
queued/running. Les nouvelles demandes sont refusées pendant une mutation, une
connexion ChatGPT en attente ou une configuration incomplète. La consultation
et l’annulation des demandes restent possibles pendant l’onboarding.

Les commandes des agents utilisent des profils de permissions Codex natifs :
lecture seule ou écriture du workspace selon la politique autorisée, réseau
désactivé, CODEX_HOME masqué et variables de clés exclues. config/read est validé
avant chaque thread. Toute surcharge legacy sandbox ou profil divergent entraîne
un refus explicite. Les options legacy de sandbox sur thread/start et turn/start
sont omises lorsqu’un profil nommé est actif : elles annuleraient cette protection.
La version qualifiée est 0.167.0 ; toute mise à jour demande une nouvelle qualification.

## Déploiement et preuves

Après build : deploy-gateway.py, puis deploy-engine.py sur worker inactif, puis
deploy-web.py, sous root. Le déploiement moteur préserve l’état, isole une release,
vérifie le socket et revient au worker précédent en cas d’échec. L’API n’est pas
redémarrée. L’installation native inclut ce service ; la mise à jour complète
pendant des runs actifs n’est pas qualifiée et ne doit pas être utilisée comme
substitut au déploiement contrôlé.

Tests et limites : QUALIFICATION.md, qualification/native/engine-setup-sandbox.json,
qualification/ui/engine-setup/browser.json. Les captures utilisent des comptes et
modèles synthétiques ; le contrôle natif utilise de vrais protocoles et aucun
appel de génération. Le propriétaire a ensuite connecté ChatGPT et choisi gpt-6.1-sol/medium ; une
réponse réelle via la file est qualifiée dans qualification/native/selected-engine.json.

Sources officielles : [authentification](https://developers.openai.com/codex/auth),
[app-server](https://developers.openai.com/codex/app-server),
[permissions](https://learn.chatgpt.com/docs/permissions).

## Conversations et catalogue — mise à jour du 27 novembre
Le bouton du composeur choisit le fournisseur, modèle et effort de la conversation. La sélection est enregistrée immédiatement dans la conversation au serveur, même sans message ; chaque mission envoyée conserve son snapshot en base. Le changement de modèle reprend le fil ; un changement de fournisseur bifurque l’historique natif dans la même conversation Nora. Les options du défaut d’installation restent dans les réglages fournisseurs.

Le catalogue transporte les prix par million de tokens entrée/sortie, la capacité outils et la fenêtre de contexte lorsqu’elles sont communiquées. Les filtres et tris n’inventent aucune valeur absente. L’API OpenAI utilise le provider `nora-openai-api` et une clé privée indépendante de l’authentification ChatGPT.

Preuves réelles : `qualification/native/conversation-engine.json` (deux modèles ChatGPT, bascule OpenRouter gratuit avec mémoire conservée, outil Projets MCP réel) et `qualification/native/selected-engine.json` (snapshot différent du défaut réellement exécuté par le worker). Le protocole des outils dynamiques reste expérimental et épinglé à Codex 0.167.0.

## Routage et limites par profil

Agents → profil → Modèle : héritage du fil, modèle fixe ou Gratuit strict
(OpenRouter, outils, contexte et prix nul vérifiés). Le choix et le niveau de
raisonnement sont figés au plan. Aucun changement du défaut ou du modèle du fil.

Contexte et quotas : badge compact dans la conversation et entrée depuis Agents.
Les durées/resets viennent de Codex, pas de fenêtres supposées. Limites : départs
de runs API/jour UTC et nombre de tentatives lecture seule dans la borne serveur.
Les écritures incertaines gardent leur réconciliation. Aucun repli payant
automatique ; nouvelle route facturée soumise à autorisation et plafond positif.
Spec : specs/ROUTAGE-QUOTAS-BUDGETS.md.
