## 13 décembre 2026 — installation native en une commande

Installation publique qualifiée sur Hetzner temporaire Ubuntu 24.04.5 x86_64 en 189 secondes, sans domaine. Révision `9952050`. HTTPS, accès privé à usage unique, services, sandbox, relance et redémarrage vérifiés. Les trois MCP locaux sont installés avec liaison au compte principal, testée sur identité synthétique. Maintenance quotidienne active, version déjà à jour. Serveur supprimé et inventaire vérifié. Comptes et modèle réels à connecter par l’opérateur. [Rapport et limites](docs/reviews/INSTALLATION-CLI-2026-12-13.md).

## 13 décembre 2026 — administration locale uniforme par MCP

Publié sur dev.natio.re, lot local-admin-mcp-r2-20261213 : trois vrais MCP locaux
Caddy, UFW et tâches récurrentes, chacun avec lecture, plan, application, reçu
réconciliable et retour arrière. Le harness les joint au catalogue des modèles ;
les listes MCP/Outils affichent leur raccordement réel. Quinze outils opérateur,
neuf en mode lecture seule, aucun pour un autre profil. Les spécialistes restent
sous sélection explicite de services.

Écritures typées via service privilégié privé, journal durable avant effet,
révisions/CAS, sérialisation, rejeu idempotent et blocage d’une issue inconnue.
Sites/règles gérés seulement, ports d’accès protégés, pas de commande libre,
d’adoption implicite d’une règle existante ni de reset UFW. L’API admin Caddy est
sur socket privé ; applications runtime et règles existantes conservées.
Les définitions des tâches passent par leur API métier, sans annuler les travaux
déjà déclenchés lors d’un rollback.

Mutations et reprises qualifiées en isolation, tâches sur SQL temporaire ;
raccordement live vérifié par SDK/HTTP harness et navigateur à quatre largeurs,
sans mutation métier ni appel de modèle réel. Le bootstrap ne déploie pas encore
ce service sur une nouvelle installation ; les observateurs historiques restent
séparés. [Contrat](docs/specs/LOCAL-ADMIN-MCP.md),
[exploitation](docs/architecture/LOCAL-ADMIN-MCP.md),
[auto-revue](docs/reviews/LOCAL-ADMIN-MCP-2026-12-13.md).

## 13 décembre 2026 — visibilité du MCP local Caddy

Publié : Caddy apparaît dans MCP et ses deux outils proxy_status/proxy_plan dans
Outils, avec recherche et détails. Catalogue issu du véritable SDK au build,
état « Non raccordé », aucun alias modèle ni contrôle d’exécution inventé.
Le module était présent dans le monorepo mais n’était pas exposé par Nora ; aucun
observateur n’est installé par ce lot. Configuration/processus Caddy et14connexions
existantes conservés. [Contrat](docs/specs/LOCAL-CADDY-INVENTORY.md),
[auto-revue](docs/reviews/LOCAL-CADDY-INVENTORY-2026-12-13.md).

## 13 décembre 2026 — continuité du contexte

Publié sur dev.natio.re : historique de messages consultable par recherche/pages/références,
synthèses sourcées et versionnées pendant les tours ordinaires, restauration selon
la capacité du modèle, longues sorties conservées par référence et métriques de
cache dans les détails des ressources. Les plafonds 100 missions / 32 échanges /
64 000 caractères ne gouvernent plus la restauration. Les anciennes sorties
natives ne sont pas réindexées implicitement. La qualité sémantique des synthèses
reste dépendante du modèle ; aucun appel modèle réel effectué pour qualifier ce
lot. [Contrat](docs/specs/PORTABLE-CONTEXT.md),
[auto-revue et limites](docs/reviews/PORTABLE-CONTEXT-2026-12-13.md).

## 12 décembre 2026 — changer de modèle en conservant la conversation

Publié : un autre modèle ou fournisseur reçoit les échanges visibles dans un
fil natif neuf. Le raisonnement chiffré de l'ancien fournisseur reste dans son
historique et n'est pas transféré. Même configuration : reprise native conservée.
Les rejets du fournisseur ont des messages distincts ; un historique incompatible
est préparé pour une reprise propre, sans génération automatique. Correction
qualifiée techniquement et en HTTPS sur le fil Snake ; modèle choisi et fichiers
conservés. [Diagnostic et limites](docs/reviews/MODEL-SWITCH-HISTORY-2026-12-12.md).

## 11 décembre 2026 — suivi durable des tâches

Publié : un plan identifié et versionné continue entre plusieurs messages et,
pour un projet, entre ses conversations. Sans projet, il appartient au fil.
Suivi commun accessible depuis le chat ; chaque bulle conserve les tâches qui
ont changé pendant cette étape et leur état historique. Ajout, annulation motivée,
amendement explicite et résultats vérifiés restent du ressort de Nora ; terminer
une réponse ne termine pas le chantier. Les objectifs du MCP Projets sont distincts.
Les anciens plans restent dans leurs réponses, sans fusion automatique.
[Contrat](docs/specs/DURABLE-WORK-PLANS.md), preuve de publication dans
[QUALIFICATION](docs/QUALIFICATION.md).

## 11 décembre 2026 — fin de la coupure automatique de cinq minutes

Le worker n'impose plus de durée totale par défaut. L'arrêt manuel, les erreurs
de transport, le bail, la concurrence et les limites d'outils restent en place.
Une durée positive explicitement configurée est conservée ; zéro la désactive.
Comportements vérifiés avec une horloge virtuelle, sans appel modèle. Aucune
relance automatique des anciennes missions interrompues.
[Auto-revue](docs/reviews/NO-IMPLICIT-MISSION-DEADLINE-2026-12-11.md).

## 11 décembre 2026 — conversation orientée résultats

Plan des tâches et critères sauvegardé avant délégation, résultats renseignés par
la coordinatrice. Progression et équipe intégrées à la bulle ; une ligne par agent
avec contribution au clic. Réponses orientées usage, détails techniques consultables.
Parcours publié et vérifié sur quatre formats, puis sur le fil OpenRouter gratuit.
Deux tâches terminées ; interruption d'un agent conservée, seconde partie reprise
par Nora après réconciliation opérateur. Les objectifs projet restent distincts.
[Auto-revue et preuves](docs/reviews/CHAT-RESULTS-TEAM-2026-12-11.md).

## Livraison du 11 décembre 2026 — deux petits projets réels

Deux conversations persistantes créées : OpenAI via abonnement ChatGPT/Codex et
OpenRouter. OpenAI : spécialistes Milo/Léa, CLI livrée, huit tests indépendamment
réussis dans le sandbox. OpenRouter : reprise exclusivement gratuite avec Muse
Ember 1.1, Léa/Milo réussis et sept tests indépendamment réussis ; usage facturé
inchangé pendant cette reprise. Essais précédents conservés, aucun crédit ajouté.
Propriété des nouveaux projets du compte historique et passage de relais
corrigés sans élargir le sandbox.
Types/format/build passent ; 174 tests réussis, 1 SQL optionnel ignoré, 35 tests
PostgreSQL dédiés réussis. Qualifications natives avec UID distincts et canari
privé réussies. Ceci ne qualifie pas tous les modèles ni tous les workflows.
[Auto-revue et preuves](docs/reviews/PROVIDER-E2E-2026-12-11.md).

## Livraison du 11 décembre 2026 — édition des skills

Skills personnels installés et méthodes intégrées éditables depuis un dialog.
Personnalisations par compte, CAS et reçus, fichiers annexes conservés ; exports
et restauration MCP adaptés. Enregistrement explicite puis synchronisation
automatique. Skills système en lecture seule. Contrôles techniques, PostgreSQL
isolé et navigateur qualifiés ; aucun essai LLM réel.
[Auto-revue](docs/reviews/SKILL-EDITING-2026-12-11.md).

## Livraison du 11 décembre 2026 — revue de tous les skills de l’app

14 méthodes d’équipe initiales et 5 skills système examinés. L’équipe conserve
10 agents et dispose de 36 skills : cadres compatibles et workflows distincts
par domaine. Identités, droits et sélections personnalisées préservés. Méthodes
métier indépendantes du fournisseur LLM ; ressources système spécifiques conservées
sans fork. Tests techniques et interface qualifiés, pas de test LLM réel.

## Livraison du 10 décembre 2026 — procédures métier détaillées

Dix agents et quatorze skills. Alma dispose d’un cadre commun et de quatre
workflows : devis, facture, avoir complet et échéancier de facturation. Méthodes
en français, contrats d’outils dans leur orthographe native. Catalogue Billing
réconcilié avec les 49 contrats actuels ; autres connexions préservées. Structure,
affichage et copies qualifiés, pas de comparatif de modèles ou de langues.

## Livraison du 10 décembre 2026 — instructions consultables

Les fiches Skills et Agents affichent leurs instructions complètes et permettent
leur copie sans ouvrir l’édition. Lecture des SKILL.md installés raccordée par le
broker natif avec isolation et limite de 256 Kio. Les personnalités personnalisées
respectent leur héritage ; le socle technique reste privé. Consultation publiée
et vérifiée sur le compte réel, sans nouvelle validation de la qualité des skills.

## Révision du 10 décembre 2026 — définitions des spécialistes

Dix rôles et dix skills revus : frontières explicites, personnalités distinctes et
procédures métier ciblées. Définitions par défaut publiées ; personnalisations et
permissions conservées. Qualification technique et interface réalisée, sans appel
LLM réel. [Auto-revue](docs/reviews/AGENT-DEFINITIONS-2026-12-10.md).

## Décision du 10 décembre 2026 — spécialistes et capacités à la demande

Nora coordonne les spécialistes et utilise un catalogue commun plutôt que tous
les contrats exposés d’emblée au modèle. Chaque spécialiste a un périmètre MCP,
figé au plan et recontrôlé à l’appel, sans élargir les droits du compte/mission.
Comptabilité, Messagerie et Infrastructure complètent le développement. Le rôle
reste indépendant du fournisseur/modèle. Code publié et qualifié par SDK/SQL/UI/natif sans génération :10 spécialistes,
8 contrats de pilotage Nora et4 côté spécialiste, droits du compte inchangés.
Aucun modèle réel universellement certifié.

## Décision du 10 décembre 2026 — tous les outils MCP

Jérôme autorise la suppression de la limite32 et l’activation de tous les outils
des services du compte, hors WhatsApp. Le catalogue reste borné à300 par serveur ;
lecture seule, portées et validations restent appliquées. Code livré et170 outils activés sur les12 services du compte hors WhatsApp ;
SDK/broker natif et UI qualifiés, pas de génération modèle réelle.
Les jetons Hetzner et OVH seront saisis par Jérôme dans le portail privé.

# Nora — cadrage fonctionnel

État courant (3 décembre 2026) : Onde publié, 40 routes produit, comptes/profils
isolés, fournisseurs, conversations et sauvegarde MCP, file, projets, dictée native,
skills, personnalités, mémoire et préférences serveur raccordés.
Le [bilan actuel](docs/BILAN-2026-12-01.md) distingue les fonctions livrées de leurs
limites. La délégation durable et le routage par spécialiste sont raccordés ;
les tâches horaires readonly et règles événementielles internes sont raccordées.
Webhooks Standard/GitHub entrants raccordés ; voix continue et parité complète
Codex restent à livrer.
Inventaires distincts Outils, Skills et Connexions MCP : actions locales, outils distants annoncés, accès modèle et dépendances non vérifiées explicités. [Sémantique et sources](docs/architecture/CAPACITES.md).
Les états datés des anciennes maquettes sont historiques.
Références : [architecture portable](docs/ARCHITECTURE-PROPOSEE.md) et [déploiement serveur cible](docs/ARCHITECTURE-SERVEUR.md).

Décision du 27 novembre : Nora/Node.js/Codex et Caddy natifs sur Ubuntu, gérés par systemd ; PostgreSQL dans Docker. Docker disponible mais facultatif pour chaque projet. L’installateur devra gérer Docker, Node.js, Codex, Caddy et UFW en préservant l’existant. Le script tout-Compose livré reste à adapter et requalifier.

Le nom du produit est **Nora**. « Neo » désignait la nouvelle version, sans faire partie de son nom. La refonte Station claire conserve le logo Nora à orbite et un en-tête commun ; le titre de conversation est prioritaire et le projet n’apparaît qu’une fois en sous-titre.

## Qualification et synchronisation — décision du 8 décembre 2026

GitHub sert à synchroniser le dépôt, sans CI GitHub Actions. Les contrôles de
qualité restent requis avant livraison. Les tests réels des scripts d’installation
se font sur un petit serveur Hetzner temporaire et peu coûteux : création,
installation et vérifications, récupération des preuves sans secrets, suppression
et vérification de suppression même si les essais échouent. Aucun nouveau test
Hetzner n’est revendiqué par cette décision ; les preuves antérieures restent
historiques.

## Navigation et prompts — 8 décembre 2026

Fichiers rejoint Ton espace dans les deux menus. Les en-têtes desktop regroupent
retour, recherche et filtres sans modifier la géométrie des en-têtes mobiles.
La bibliothèque, la création, la modification et l’aperçu des prompts ont des pages
à leurs URLs existantes ; les prompts rapides restent accessibles du composeur.
Contrat et réception : [navigation et prompts](docs/specs/NAVIGATION-ENTETES-PROMPTS.md).

## Pièces jointes — 8 décembre 2026

Le dépôt PJ accepte tous types de fichiers, avec 50 Mo/fichier et 20 fichiers/200 Mo
par demande. Originaux persistants dans le workspace et visibles dans l’historique,
transfert par blocs avec reprise, téléchargement et aperçus image/PDF. Les PDF et
formats bureautiques modernes ont une extraction texte bornée ; les autres formats
restent disponibles en original. Le modèle reçoit des références vers les fichiers,
pas leur binaire. [Contrat et limites](docs/specs/PIECES-JOINTES-PERSISTANTES.md).
Pas de migration implicite des anciens fichiers intégrés comme texte dans le prompt.

## Présentation du gestionnaire PJ — 8 décembre 2026

Le gestionnaire reprend la composition de Nora existante : miniatures, lignes
compactes, corbeilles et pied Ajouter/Terminer fixe ; plein écran sur téléphone et
panneau à droite sur grand écran. Dépôt persistant et aperçus conservés.
[Contrat visuel et réception](docs/specs/GESTIONNAIRE-PJ-REFERENCE-NORA.md).
Le composeur montre uniquement le compte des PJ sur le trombone ; les fichiers
prêts peuvent être envoyés sans texte. Les limites du panneau sont centrées.
[Compteur et envoi PJ seules](docs/specs/COMPTEUR-PJ-ENVOI-SANS-TEXTE.md).

## Filtres desktop et composeur — 9 décembre 2026

Les contrôles Skills et Agents sont alignés à 36 px en desktop ; filtres mobiles
conservés. Envoyer porte le fond vert, le micro reste une icône au repos et
conserve son état d’écoute distinct. [Contrat](docs/specs/ALIGNEMENT-FILTRES-ET-ENVOI.md).

## Barres et actions communes — 9 décembre 2026

Projets et Mémoire utilisent les contrôles desktop alignés communs. Les pages
raccordées disposant d’Actualiser partagent une même icône dans l’en-tête.
Conversations utilise les filtres Actives / Archives / Corbeille ; la lecture
globale des notifications rejoint leur barre. Aucun changement de stockage ou
service. [Contrat](docs/specs/BARRES-FILTRES-ACTIONS-COMMUNES.md).

## Listes et textes utiles — 9 décembre 2026

Toutes les listes métier ont un rafraîchissement raccordé, y compris Agents,
Prompts, Conversations, Activité, Recherche, Journal, Fournisseurs et l’accueil.
Les rappels permanents de stockage/sauvegarde normale et les descriptions
redondantes sont retirés ; attentes, erreurs, états vides et contenu des items
restent visibles. [Contrat et inventaire](docs/specs/LISTES-ACTUALISABLES-ET-TEXTES-UTILES.md).

## Réglages regroupés — 9 décembre 2026

Une page à trois onglets : Général (compte, affichage, déconnexion), Notifications
(préférences et appareil intégrés), Système (défauts, fournisseurs et diagnostic
repliable). Les anciens liens Session/Moteur mènent au bon onglet. Aucun nouveau
parcours en chaîne ; onglets dans l’URL, actions raccordées et dialogs contextuels.
[Contrat](docs/specs/REGLAGES-COMPACTS.md).

## Conventions communes

Les exigences de cohérence des libellés, en-têtes, indicateurs et footers de messages sont consignées dans [les conventions UI](docs/CONVENTIONS-UI.md). Elles sont indépendantes de la validation du thème graphique.

## Direction visuelle active

Onde est la référence validée le 28 novembre. En-tête bloc fixe, avatars transparents,
composeur pleine largeur, prompts rapides, desktop dédié et URLs lisibles.
Specs actives : IMPLEMENTATION-ONDE.md, URLS-ET-DESKTOP.md ; la cible fonctionnelle
reste l’architecture portable et docs/PLAN-INTEGRATION.md.

## Historique de direction visuelle — Station claire (remplacée)

Le 27 novembre 2026, Jérôme retient Station claire après la version v4 : science-fiction lumineuse, surfaces porcelaine, bleu glacier, touches lilas et orange. Logo Nora à orbite, drone comme avatar et dessin d’en-tête conservés. La direction QG studio du 26 novembre reste historique.

Le dossier de référence est [design/station-claire/README.md](design/station-claire/README.md) : **128 écrans** (120 mobiles, 4 tablette, 4 ordinateur), 6 planches de composants et 6 parcours. Téléphone 360 × 780 CSS px, rendu à 2× ; contrôles supplémentaires des vues mobiles en 320 × 568 et 360 × 648. PNG individuels, vues supplémentaires après défilement, PDF indexé et archive des images. Les ressources logo/drone sont extraites avec imagegen ; les écrans sont rendus à partir de composants communs pour préserver les proportions et la cohérence. Ces images ne qualifient pas les services. La refonte web est maintenant intégrée sur 128 routes : [état des raccordements et captures](design/station-claire/IMPLEMENTATION-WEB.md). Les services absents restent en aperçu identifié ; l’API missions et les interactions locales sont raccordées.

Navigation Station claire : QG / Projets / Activité ; les conversations sont accessibles depuis le menu et les actions voix/écrit. Le composeur reste au centre de la conversation. Un vrai menu dessert agents, routines, workflows, skills, Prompts, connexions, modèles et réglages. Les en-têtes de bulles contiennent auteur/date/actions ; leurs footers alignent fournisseur/modèle/durée/tokens sur une ligne. Les métriques absentes sont explicitement signalées.

Sur petit téléphone, la densité doit permettre de voir les actions utiles malgré les barres du navigateur : en-tête et navigation compacts, illustration secondaire, espacements réduits, texte lisible et cibles tactiles conservées.

La voix est l’entrée principale. Nora déduit le contexte utile, prépare et exécute les actions réversibles déjà autorisées, choisit les agents et modèles, puis présente un résultat vérifié. L’écriture, les formulaires, les réglages et les switches restent disponibles en secours. Les mêmes actions et droits s’appliquent aux deux modalités. Demander uniquement les précisions réellement manquantes. Une coupure conserve le brouillon et le contexte ; une issue externe inconnue exige une réconciliation avant tout rejeu.

## Besoins exprimés par Jérôme

- Une assistante personnelle pour tous ses projets et ses tâches quotidiennes.
- Une utilisation pratique sur téléphone, autour de Codex CLI.
- Nora aide à piloter les différents projets et conserve la vue d’ensemble.
- Elle ne réalise pas tout elle-même : elle délègue à des sous-agents et agents spécialisés.
- Nora et ses agents choisissent les skills adaptés aux projets et aux objectifs.
- Ils créent de nouveaux skills pour les tâches répétitives.
- Changer facilement de fournisseur et de LLM en conservant le cœur Codex CLI.
- Ajouter facilement des skills, des tâches récurrentes et des workflows déclenchés par des événements.
- Mettre les runs en file et limiter le parallélisme selon les ressources et quotas disponibles.
- Choisir un modèle adapté à chaque tâche, sans employer systématiquement le plus cher ou le plus puissant.
- Utiliser aussi des LLM gratuits et prévoir les interruptions, les reprises et les nouvelles tentatives.
- Produire du code propre, modulaire et conforme aux conventions standards ; conserver des instructions et skills portables pour faciliter un changement de harness.
- Pouvoir utiliser depuis l’interface toutes les fonctionnalités de Codex CLI, notamment la voix.

## Traduction fonctionnelle proposée

Nora reste l’interlocutrice principale. Elle clarifie le résultat attendu, rattache le travail au bon projet ou au quotidien, distribue les missions et restitue les résultats vérifiés.

Chaque mission déléguée indique l’objectif, le contexte utile, les livrables attendus et les limites d’action. Le résultat revient à Nora avec ses preuves et ses éventuels blocages. La délégation ne vaut pas achèvement : Nora suit le travail et vérifie le résultat avant de l’annoncer terminé.

Avant une mission, les agents recherchent les skills pertinents et appliquent leurs instructions. Pour une méthode répétitive, ils réutilisent ou améliorent un skill existant avant d’en créer un nouveau. Un skill conserve une procédure ; une tâche planifiée déclenche une exécution à une échéance. Les deux fonctions restent distinctes.

Le pilotage doit rendre visibles les prochaines actions, les travaux délégués en cours, les résultats obtenus, les blocages et les décisions qui nécessitent Jérôme.

## Extensibilité et automatisations

Exigence : conserver Codex CLI comme moteur et rendre le choix fournisseur/modèle configurable, sans réécrire les projets, les skills ou les workflows. La conservation du contexte lors d’un changement de modèle devra être qualifiée ; elle n’est pas acquise par le seul changement de configuration.

Point documentaire vérifié le 26 novembre 2026 : la documentation officielle indique qu’un fournisseur personnalisé ou une passerelle doit exposer un endpoint compatible Responses API. Les versions actuelles ne prennent pas en charge `wire_api = "chat"` ni un endpoint limité à Chat Completions. L’objectif de facilité de changement ne signifie donc pas compatibilité universelle immédiate. Prévoir la qualification des outils, du streaming et des conversations pour chaque fournisseur retenu ; étudier une passerelle si nécessaire sans modifier le cœur de Codex.

Source : https://learn.chatgpt.com/docs/models#other-models

Trois objets doivent être faciles à ajouter et à maintenir :

- Skill : procédure réutilisable choisie par Nora ou ses agents.
- Tâche récurrente : exécution planifiée avec fréquence et fuseau explicites.
- Workflow événementiel : suite d’actions déclenchée par un événement défini, par exemple réception d’un document, nouveau message ou fin d’une mission. Ces exemples sont des pistes, pas des intégrations déjà choisies.

Proposition de fonctionnement : les déclencheurs alimentent une exécution suivie par Nora, qui peut déléguer aux agents. Conserver un historique des exécutions et de leurs résultats ; gérer les doublons d’événements, les reprises après incident et les échecs sans répéter aveuglément une action externe. Les limites d’action s’appliquent aussi aux exécutions automatiques.

## File d’exécution, choix des modèles et résilience

Les besoins ci-dessus sont exprimés par Jérôme. Les mécanismes suivants sont une proposition de conception à qualifier avec le moteur Codex CLI.

### Ordonnancement

- File durable commune aux demandes directes, missions déléguées, tâches récurrentes et workflows événementiels. Une attente fournisseur ne doit pas occuper inutilement une place d’exécution.
- Limites configurables de runs actifs au total et par fournisseur/compte/modèle, complétées par les quotas de requêtes et tokens et les limites de ressources de l’hôte. Aucun nombre de places n’est fixé sans mesure ou limite connue.
- Priorités avec équité entre projets pour éviter qu’un projet ou des relances monopolisent la capacité. Prévoir de la capacité pour les échanges interactifs.
- Suivre les dépendances entre missions ; un parent attendant ses sous-agents ne doit pas bloquer toutes les places dont ils ont besoin. Comptabiliser aussi les sous-agents lancés par le moteur afin de ne pas contourner les limites.
- Empêcher deux agents de modifier concurremment les mêmes ressources incompatibles : sérialisation ou isolation du travail selon la mission.
- États visibles proposés : en file, en cours, en attente de quota, en attente d’une dépendance ou de Jérôme, à réconcilier, réussie, échouée, annulée. Distinguer mission logique et tentatives d’exécution.

### Routage des modèles

- Catalogue de fournisseurs/modèles avec capacités qualifiées : outils, sorties structurées, contexte, modalités nécessaires, coût et disponibilité. Le caractère gratuit n’est pas une preuve de compatibilité ou de qualité suffisante.
- Chaque mission précise le résultat attendu et les capacités nécessaires. Choisir le modèle le moins coûteux parmi ceux jugés suffisants pour ce résultat, en tenant compte aussi de la fiabilité et de la latence.
- Choix d’un profil de modèle par mission ou agent ; possibilité de choix manuel. Un modèle plus puissant peut être utilisé après échec de validation, dans une politique d’escalade bornée.
- Plafonds de coût, de tokens, de durée et de tentatives. Le recours à un fournisseur payant après un modèle gratuit doit être couvert par un budget autorisé ; aucune bascule payante implicite hors budget.

### Interruptions et reprises

- Sauvegarder les missions, leurs étapes, les résultats intermédiaires, les références d’artefacts et les actions effectuées, indépendamment de l’interface mobile.
- Distinguer erreurs temporaires (quota, réseau, indisponibilité), incompatibilités et échecs de qualité : attendre et réessayer pour les premières, adapter ou arrêter pour les autres. Respecter les délais fournisseur et espacer les essais avec une part aléatoire ; plafonner les tentatives et la durée totale.
- Écarter temporairement un fournisseur défaillant ; reprendre après son rétablissement ou utiliser un repli compatible autorisé. Éviter les boucles d’essais et les requêtes répétées pendant une coupure.
- Détecter les workers interrompus via un bail renouvelé et empêcher un ancien worker de valider une étape après réattribution. Après une interruption, réconcilier les actions externes dont l’issue est inconnue avant toute répétition.
- Ne pas promettre une exécution exactement une fois : utiliser les clés d’idempotence quand elles existent, sinon relire l’état ou demander une décision si l’incertitude reste matérielle.
- Un changement de modèle reprend depuis un état et des consignes explicites, avec validation du contexte utilisable ; la migration d’un état interne de raisonnement n’est pas supposée possible.
- L’annulation doit empêcher de nouvelles tentatives et signaler les effets déjà réalisés. Les résultats partiels et erreurs restent consultables.

### Scénarios de qualification à prévoir

- Dépasser la capacité configurée : les missions supplémentaires attendent et reprennent sans dépasser la limite, sous-agents compris.
- Simuler quota épuisé et panne d’un fournisseur gratuit : attente ou repli autorisé, sans boucle ni dépense hors budget.
- Couper un worker et redémarrer le service : mission retrouvée, progression préservée et aucun doublon d’action externe lors de la reprise.
- Faire échouer la validation d’un résultat produit par un modèle économique : escalade bornée ou blocage explicite.
- Saturer la file avec un parent et ses enfants : aucune impasse ; les autres projets et demandes interactives gardent accès à la capacité.

## Standards, modularité et portabilité

Exigence exprimée par Jérôme : utiliser notamment les fichiers `SKILL.md` et `AGENTS.md` selon leurs conventions afin de faciliter un changement de harness. Les noms de fichiers sont sensibles à la casse.

Principes retenus pour le développement :

- Instructions de travail du dépôt dans `AGENTS.md`. Ce fichier guide les agents ; il ne constitue pas à lui seul un registre ni une configuration d’agents spécialisés.
- Skills en dossiers autonomes avec `SKILL.md`, métadonnées standard `name` et `description`, et ressources relatives au dossier. Garder les métadonnées spécifiques à un moteur dans une extension séparée quand nécessaire.
- Préférer les protocoles établis, notamment MCP pour les outils et contextes externes lorsque pertinent. Éviter un format Nora propriétaire lorsqu’un standard adapté existe.
- Isoler l’intégration à Codex dans un adaptateur. Les modules de projets, tâches, workflows, file, routage et stockage ne doivent pas dépendre de ses identifiants ou événements internes. Conserver les identifiants métier séparément des identifiants du moteur.
- Interfaces explicites, schémas versionnés aux frontières, dépendances dirigées et responsabilités limitées par module. Ne pas multiplier les abstractions sans besoin concret.
- Conserver les projets, décisions, messages utiles, missions et artefacts dans des formats exportables documentés. Le changement de harness doit permettre de reconstruire un contexte exploitable sans prétendre transférer son état interne.
- Configurations, secrets et données métier séparés ; aucune dépendance à des chemins absolus propres à l’installation dans les contenus portables.
- Pour les tâches, événements et rôles spécialisés sans format inter-harness retenu, documenter un schéma ouvert et versionné et isoler la conversion. Ne pas présenter un schéma interne comme une norme universelle.
- Formatage, lint, vérification des types lorsque le langage le permet et tests ciblés des contrats et comportements importants. Choisir l’outillage avec la stack, encore non décidée.

Preuve de portabilité à prévoir : charger un même skill sans le réécrire et transmettre un projet exporté à un second harness, en documentant les adaptations nécessaires et les capacités manquantes. Un simple adaptateur fictif ne suffira pas à démontrer une migration réelle.

Références documentaires consultées le 26 novembre 2026 :

- https://developers.openai.com/cookbook/examples/skills_in_api#what-is-a-skill
- https://learn.chatgpt.com/docs/agent-configuration/agents-md#layer-project-instructions

## Couverture de Codex CLI et voix

Qualification ponctuelle du 26 novembre 2026 : chaîne indépendante réelle réussie **audio synthétique français → Whisper.cpp base local → app-server Codex CLI 0.167.0 → Nemotron gratuit via OpenRouter → outil natif de lecture d’un fichier → Piper local → audio décodé et retranscrit**, avec code aléatoire absent de l’entrée et retrouvé dans la sortie. Le démarrage vocal natif direct vers le même fournisseur échoue avec une erreur WebSocket 404 ; aucune impossibilité universelle n’en est déduite. Preuves et limites : `qualification/voice/README.md`. Cette preuve n’établit pas la qualité avec microphone réel, le full-duplex ou l’ergonomie sur téléphone. La pile vocale de production reste à choisir.

Correction de Jérôme après revue du storyboard : **la voix est au centre de tous les parcours**, et non un mode secondaire. Réduire au minimum les opérations manuelles : exprimer une intention suffit à Nora pour organiser, déléguer et préparer/exécuter les actions déjà autorisées, sans formulaire ni validation redondante. Garder les switches, actions rapides et réglages avancés comme accès direct facultatif. Ne demander que les informations indispensables absentes ou les décisions matérielles non couvertes. Les premières vues individuelles corrigées et les nouvelles règles sont dans `design/voix-mobile/README.md` ; la série initiale reste à réviser.

Contraintes de présentation : un vrai rapport de téléphone proche de 390 × 844 par vue, une seule surface principale à la fois, commandes en bas et illustrations compactes. La validité des zones tactiles, du clavier et du responsive doit être vérifiée sur interface réelle, pas déduite d’une image.

Exigence : l’interface doit viser la couverture fonctionnelle de Codex CLI, pas seulement l’envoi de prompts et l’affichage de réponses. Construire un inventaire des fonctionnalités de la version retenue et suivre pour chacune : accès natif par l’intégration, adaptation nécessaire, support expérimental ou indisponibilité vérifiée. Garder cet inventaire à jour lors des changements de version. Ne pas promettre une parité complète sans qualification.

Le périmètre à inventorier inclut notamment les conversations et leur reprise, les commandes de session, le choix du modèle et ses réglages, les modes de travail, les interruptions, les validations, les outils/MCP, les skills, les agents, les pièces jointes et les fonctions vocales. Cette liste est un périmètre de vérification, pas une certification de leur disponibilité via une API.

Voix : permettre de parler à Nora depuis le micro du téléphone et d’entendre ses réponses, avec démarrage/arrêt de la conversation, coupure du micro et réglages de voix selon les capacités réellement exposées. Tester les permissions micro, la lecture audio, les interruptions et les coupures réseau sur téléphone réel. Distinguer conversation vocale et simple dictée ; ne pas remplacer silencieusement la première par la seconde.

Point documentaire vérifié le 26 novembre 2026 : la documentation officielle décrit `/voice` ou F8, ainsi que `/voice mute`, `/voice stop` et `/voice settings`, sous réserve que la version CLI et la session prennent en charge la voix. Cela ne démontre pas à lui seul que ces fonctions sont accessibles à un client mobile personnalisé via app-server. L’exposition audio, l’authentification nécessaire, les coûts et la compatibilité avec les autres fournisseurs restent à qualifier. Le micro doit être celui du téléphone, pas celui de l’hôte distant.

Source : https://learn.chatgpt.com/docs/developer-commands#talk-to-codex-with-voice

Privilégier les interfaces publiques du moteur pour chaque fonction. Si une fonction n’y est pas accessible, documenter l’écart et évaluer une adaptation isolée ; ne pas coupler tout le produit à l’analyse de l’affichage terminal. La voix doit également rester un module remplaçable afin de conserver la portabilité du reste de Nora.

## Points à préciser au fil du cadrage

- Parcours et écrans prioritaires sur téléphone.
- Continuité des conversations, des projets et des travaux après fermeture de l’interface.
- Organisation des agents spécialisés et gestion des missions concurrentes.
- Sources de vérité et réutilisation des services existants de mémoire, projets et outils.
- Modalités de qualification et de maintenance des skills créés.

## Limites actuelles

Ce document ne prouve pas que les fonctions du harness existent déjà. L'architecture
portable est retenue ; l'intégration proposée à Codex passe par un adaptateur
app-server et reste à implémenter et qualifier sur la version choisie.

## Services de données — décision du 26 novembre

Jérôme retient la séparation des données durables et du moteur, avec services
mutualisés par utilisateur sur la machine nora-mcps. Les fichiers Markdown, skills
et ressources restent locaux sur l'hôte d'exécution, avec sauvegarde distante
facultative à construire ; GitHub complète les sauvegardes pour les projets de code.

Sur demande explicite, MCP Conversations construit et déployé sur mcps.natio.re :
14 outils, historique ordonné privé, résumés versionnés, reçus idempotents, baux et
reprise. Portail refait dans la direction QG studio. Les clients existants ne sont
pas migrés implicitement. Contrat : /projects/nora-mcps/docs/CONVERSATIONS.md.
57 contrôles SQL/SDK, 19 HTTPS, 106 portail HTTP/SQL et 17 vues navigateur vérifiés ;
sauvegardes avant/après déploiement restaurées en environnement isolé.
Le frontend Nora et l'adaptateur Codex restent à construire et raccorder.

## Architecture du harness — accord du 26 novembre

Jérôme approuve `docs/ARCHITECTURE-PROPOSEE.md` comme référence : cœur Nora
indépendant du moteur, backend modulaire avec API et workers, Codex CLI intact
derrière un adaptateur, services de données MCP partagés et workspaces locaux.
TypeScript côté serveur et PostgreSQL pour l'état durable de l'orchestrateur
sont retenus comme direction ; les versions et contrats détaillés restent à figer.
Instructions et skills portables, formats spécifiques Nora documentés/versionnés,
permissions et budgets imposés dans le code. La portabilité doit être prouvée
avec de vrais harness ; aucune reprise identique de leur état interne promise.

Le MCP Fichiers/Sauvegardes attend la mise en place de la structure du harness.
Prochaine étape : construire le socle et qualifier une première exécution via
l'adaptateur Codex, avant d'étendre aux parcours complets de l'interface.

## Socle livré — 26 novembre

TypeScript strict, contrats et ports indépendants du moteur, API HTTP authentifiée,
worker, file PostgreSQL persistante, checkpoints et adaptateur app-server Codex.
Rejeu idempotent, capacité centrale, verrou workspace/session, baux et fencing,
annulation, reprises bornées en lecture seule et réconciliation explicite d'une
écriture incertaine. Docker Compose et installateur Ubuntu avec profils dédiés
AppArmor/seccomp, moteur UID1000, secrets et état hors Git.

Parcours réel : mission HTTP, lecture d'un fichier synthétique dont le code est
absent du prompt, réponse vérifiée ; nouveau processus Codex reprenant le fil et
son contexte. Modèle gratuit vérifié à l'appel. Lecture native en conteneur
également vérifiée. Preuves : qualification/foundation et docs/QUALIFICATION.md.

Les interfaces web/mobile, voix, notifications, branchement des MCP de données,
agents natifs, routage des modèles, budgets financiers et routines restent à réaliser.
Ce socle n'établit pas la parité complète avec Codex ni la portabilité testée sur
un second harness réel. Les données et conversations des clients existants restent
dans leurs services respectifs ; aucun nouveau raccordement implicite.

## Lot monorepo et MCP locaux du 27 novembre

Structure cible et automatisations documentées dans docs/architecture/. Deux MCP indépendants implémentés en stdio pour observation et aperçus uniquement : UFW et Caddy. Primitives communes sans logique métier système ; dépendances npm explicites. Diagnostic Ubuntu et modèles d’unités des observateurs ajoutés. Aucun changement du pare-feu, reverse proxy ou service de l’hôte effectué. Mutations, installation native complète, automatisations, frontend et intégrations restent à réaliser.

## Première chaîne utilisable publiée

Le27 novembre : nora-dev héberge désormais le QG/conversation/activité sur
https://dev.natio.re, avec accès privé aux missions et vrai moteur Codex natif.
PostgreSQL reste conteneurisé. Modèle OpenRouter gratuit pour ce premier essai,
clé hors Git et hors navigateur. Build,14 tests unitaires/MCP/auth,10 contrôles
PostgreSQL, mission/reprise natives et parcours navigateur qualifiés. Les futures
fonctionnalités et l’application des changements UFW/Caddy restent à construire.


## Onboarding du compte MCP — 27 novembre

Création et connexion directement dans les formulaires de Nora. Le serveur MCP
reste l’autorité des comptes ; les identifiants lui sont transmis en HTTPS par
la passerelle, sans stockage durable ni accès des agents au mot de passe.
Aucun onglet externe ni code à saisir pour l’utilisateur. Le premier rattachement
reste réservé au lien privé ; ensuite connexion au propriétaire sans rotation
des clés. Accès Mémoire/Projets/Coffre enregistrés privés ; utilisation par les
agents à raccorder. Voir [contrat et qualification](docs/ONBOARDING.md).

## Configuration du moteur après le compte MCP — 27 novembre

La connexion MCP n’est que la première étape : fournisseur, authentification,
modèle/effort, nom et fuseau sont requis avant le QG. ChatGPT est un mode de
connexion distinct d’OpenAI API, avec consentement officiel OpenAI. Le moteur
recharge le profil serveur à chaque exécution ; le cache natif d’identifiants
est masqué aux commandes des agents. Voir docs/ENGINE-SETUP.md.

## Données Projets et accès Conversations — 27 novembre

Fournisseur ChatGPT choisi et réponse réelle qualifiée. Les projets MCP sont
maintenant lisibles et modifiables depuis Nora, avec objectifs/tâches/blocages,
versions et reçus. Première discussion locale corrigée : son UUID provisoire
ne désigne plus à tort une session existante. Conversations dispose d’une
autorisation dédiée intégrée et d’une lecture paginée de l’historique partagé.
Les nouveaux échanges restent locaux ; association aux workspaces, synchronisation
avec baux et outils LLM sont encore à réaliser. Voir docs/PROJECTS-DATA.md.

## UI réellement opérationnelle — demande du 27 novembre

Jérôme exige de retirer les fonctions non raccordées de l’application, corriger
les visuels, définir un plan et des specs avant le code, puis effectuer une revue.
33 routes produit remplacent les 128 routes mêlant implémentation et maquettes.
Aucun catalogue ou mode design public ; concepts historiques conservés hors bundle.
Micro/photo, métriques vides, notifications sans livraison et menus futurs retirés.
Spécification : docs/specs/UI-OPERATIONNELLE.md ; revue : docs/reviews/REVUE-NETTOYAGE-UI.md.


## Correction navigation et formes — 27 novembre

La dernière demande remplace la barre QG/Projets/Activité : QG, Conversations,
Projets avec libellés horizontaux. Activité est secondaire. Menu sans tuiles ni
CTA géant, créations en FAB contextuels, contrôles peu arrondis (4/8/10 px).
Renommage visible depuis l’en-tête de chaque conversation. Contrat dans
docs/specs/NAVIGATION-FAB-ET-TITRES.md.


## Explorations visuelles — Signal conservé, Prisme

Jérôme apprécie beaucoup Signal et souhaite le garder pour comparaison, sans
remplacement du produit. Une troisième piste Prisme inclut les connexions compte,
fournisseur et MCP. Prototypes isolés, données et authentification simulées.
Décisions : design/explorations/CHOIX.md ; contrat Prisme :
docs/specs/PRISME-EXPLORATION.md et design/explorations/prisme/BRIEF.md.


## Interlocutrice unique — 28 novembre 2026
Jérôme réaffirme que l’humain parle uniquement à Nora ; elle coordonne agents et
sous-agents. Leur travail peut rester visible dans un suivi facultatif. Supprimer
de la cible de design tout sélecteur de destinataire ou affectation manuelle
obligatoire. Réglages avancés possibles, séparés du parcours quotidien. Contrat :
docs/specs/INTERLOCUTRICE-UNIQUE.md. La nouvelle piste Aparté l’illustre en images,
sans changement du produit raccordé.

## Douze prénoms et nouvelle proposition complète — 28 novembre 2026
La demande remplace la distribution v1 : douze personnages au total, Nora comprise,
avec de vrais prénoms et des spécialités à décider après. Identités v2 :
Nora, Lin, Atlas, Iris, Milo, Oscar, Léa, Sacha, Alma, Jules, Zoé, Adam.
Aucun agent opérationnel créé ; les rôles historiques v1 ne font plus autorité.
Tempo propose une architecture nouvelle de journal quotidien et de commande
vocale, en six planches / 24 vues majeures, pas une adaptation de Clair.
Dossier : design/explorations/tempo/INDEX.md ; spécification :
docs/specs/TEMPO-PROPOSITION-COMPLETE.md. Images seulement, produit raccordé préservé.

## Repères fixes et futurisme lumineux — 28 novembre 2026
Personnages v2 fortement appréciés ; explorer Nora plus mystique/vivante, sans
remplacer les onze autres ou attribuer leurs métiers. Style Tempo apprécié,
nouvelle direction Aurore plus futuriste mais claire. Sur mobile, groupe supérieur
fixe avec titre, recherche et filtres ; contenu seul défilant, compositeur fixe
en bas. Comportement clavier et petits écrans à qualifier avant code.
Maquettes : design/explorations/aurore/INDEX.md.

## Aurore appréciée — en-têtes et menu à affiner
Jérôme aime vraiment beaucoup Aurore, demande uniquement compacité des headers,
titres moins dominants, sous-titres et menu revu. Conversation en titre, dossier
en sous-titre ; recherche/filtres restent fixes. Autres alternatives Nora encore
ouvertes. Révision en images : design/explorations/aurore-v2/INDEX.md.

## Nora Synthétique validée et fidélité web
Jérôme valide la variante 2 Synthétique de design/identite-aube/aube-harmonisee.png.
Aurore v2 demeure la référence. Les designs proposés doivent être réalisables
avec la stack web et implémentés fidèlement ; vérifier les effets incertains
avant proposition. Contrat : docs/specs/FIDELITE-DESIGN-WEB.md.

## Aurore v2 et Nora Synthétique implémentées — 28 novembre 2026
Thème et avatars intégrés aux parcours raccordés ; galerie des douze personnages,
en-têtes/outils fixes, menu overlay, compositeur vocal à droite et entrée globale
créant un fil durable isolé. Pas de métriques inventées ni boutons de fonctions
non raccordées. Déployé sur dev.natio.re, ancien produit et labs conservés.
Contrat : docs/specs/IMPLEMENTATION-AURORE.md ; auto-revue :
docs/reviews/REVUE-AURORE.md ; preuves déployées : qualification/ui/aurore/live.json.

## Impulsion — proposition codée avant les captures
Après rejet du rendu Aurore (écarts visuels/alignements/espacements), Jérôme
demande un nouveau design futuriste pratique et fun réellement implémentable.
Prototype Impulsion isolé publié sur /lab/impulsion/, captures du même HTML/CSS,
police auto-hébergée et avatars conservés. Tests sur cinq formats, contrôle HTTPS
avec empreintes des ressources et zéro API. Direction non encore approuvée.
Produit actuel conservé bit à bit. Voir design/explorations/impulsion/README.md.

## Autre univers confirmé — Circuit
Jérôme choisit explicitement de changer d’univers, Aurore écartée. Circuit est
une seule vue de conversation HTML/CSS avec géométrie mesurée avant captures :
axes communs et entrée/micro48px, menu/dialogs, prototypes de modèles/dictée.
Aucun changement du produit raccordé ; retour artistique attendu.
Sources design/explorations/circuit ; preuves qualification/ui/circuit.

## Onde et transparence des personnages — 28 novembre 2026
Circuit est apprécié pour son purisme et sa géométrie seulement. Nouvelle
proposition Onde (conversation/plan) isolée, alignements mesurés avant capture.
Exigence nouvelle : fonds transparents pour portraits et icônes ; couleurs
d’arrière-plan en CSS. Atlas PNG RGBA et 12 SVG disponibles dans design/identite-v3,
alpha contrôlé par navigateur et aperçu sur trois fonds CSS. L’atlas courant
du produit est remplacé, sans changement de thème ou de comportement.
Sources et preuves : design/explorations/onde, qualification/ui/onde.


## Onde validé et début d’implémentation — 28 novembre 2026

Jérôme valide explicitement Onde et autorise son portage dans le produit connecté.
Premier lot : skin actif unique, en-tête bloc fixe, navigation, composeur pleine largeur,
autogrow et prompts rapides, habillage des routes réellement raccordées.
Contrat : docs/specs/IMPLEMENTATION-ONDE.md ; auto-revue et preuves dédiées.
Les nombres et données du prototype ne sont pas des données produit. Les fonctions
agents exécutables/skills/personnalités/automatisations restent des lots à raccorder.


## URLs et desktop — 28 novembre 2026

À la demande de Jérôme, remplacement des codes d’écrans dans les adresses par des
chemins lisibles, en gardant les favoris, UUID et données. Desktop Onde dédié : sidebar
persistante, projets en grille, contexte de fil sur grand écran, lecteur à largeur bornée.
Contrat docs/specs/URLS-ET-DESKTOP.md ; preuves qualification/ui/desktop-routing.

## Mémoire MCP — 28 novembre 2026

Vue Onde /memoire raccordée au vrai service : recherche/filtres, provenance,
révisions, création/correction et oubli confirmé avec contrôle de version. Outils
Nora de recherche/lecture activables séparément dans Connexions, aucun secret ni
écriture modèle. Aucun contenu mémoire stocké dans le navigateur ; reprise de
création et conflits qualifiés. 44 tests backend, 14 PostgreSQL et douze suites
navigateur réussis ; Codex sans génération, cycle MCP synthétique nettoyé et
contrôle HTTPS avec session QA révoquée. Déployé, 37 routes réelles.
Mémoire et personnalité restent distinctes ; synchronisation Conversations non
encore raccordée. Contrat docs/specs/MEMOIRE-MCP.md et auto-revue dédiés.

## Conversations MCP — première tranche du 29 novembre 2026

Option « Copie partagée » dans les options d’un fil : consentement, file persistante,
pause/reprise, compte et UUID liés, reprise idempotente après coupure et baux courts
pour publier les succès déjà calculés. Aucun LLM lancé par cette file. Les fils
existants restent locaux sans activation explicite ; instructions natives et traces
outils non exportées. Dates distantes de publication, pas migration d’historique.
49 tests backend, 15 PostgreSQL isolés, treize suites UI réussis. API/moteur/web
déployés après sauvegarde SQL et migration additive 006 ; HTTPS contrôlé en lecture
seule, session QA révoquée. Clé Conversations actuellement absente : zéro publication,
écriture MCP réelle non qualifiée jusqu’à autorisation depuis Nora. Reprise d’un
fil d’un autre harness non encore implémentée. Spec/auto-revue/preuves dédiées.

## Connexions et publication réellement éprouvées — 29 novembre, soirée UTC

Après autorisation par Jérôme : quatre MCP connectés, publication Conversations
réelle testée avec son worker et sa passerelle. Coupures après commit, reçus,
reprise, expiration, pagination et conflit de séquence éprouvés sur un fil QA et
une base locale jetable. Correction de l’état d’autorisation qui disparaissait
après une pause. 49 tests backend, 15 PostgreSQL, treize suites UI et cinq sondes
natives Codex réussis. Voix Whisper éprouvée via HTTPS avec audio synthétique WAV et WebM/Opus.
Mémoire/projets/personnalité et isolation des sources revérifiés. Aucun appel LLM,
aucune conversation utilisateur existante modifiée ; QA local nettoyé et deux
copies QA distantes archivées. Reprise inter-harness encore à implémenter.

## Correction de la dictée — 30 novembre 2026

Après signalement de transcription déformée : capture microphone isolée et
interruptions corrigées, silence rejeté avant Whisper, modèle local small quantifié
éprouvé avec une voix humaine publique passée par le vrai navigateur. 50 tests
backend, quatorze suites UI, reprise ciblée permissions et essai HTTPS déployé
réussis, sans mission LLM ni modification des messages existants. Le résultat est
meilleur sur cet extrait mais altère encore un temps verbal ; la latence mesurée
est 23,9 s après arrêt sur ce petit serveur. Micro physique et accent personnel
restent à vérifier. Specs, auto-revue et preuves sous `qualification/voice`.

## Voix native Codex raccordée — 30 novembre, matin UTC

Le bouton micro passe désormais par Codex AVAS/WebRTC avec ChatGPT, sans clé API
séparée ni Whisper en secours. Texte reçu en direct dans le brouillon, puis envoi
volontaire avec le LLM du fil. La conversation vocale bidirectionnelle complète
reste distincte. Service Whisper désactivé. File partagée, concurrence bornée,
profil voix sans accès aux projets/credentials/outils, fermeture sur arrière-plan
ou perte de l’hôte. Tests : 54 backend, 16 PostgreSQL isolés, 14 suites UI et reprise
ciblée. Contrôle de permissions natif avec témoin positif ; voix humaine publique
et silence réels sur HTTPS réussis, aucun message Nora envoyé automatiquement.
Dernière mesure : premier texte 4,916 s, finalisation 1,7 s ; le temps verbal peut
encore être altéré. Micro physique personnel non validé. Source/spec/auto-revue et
preuves dédiées sous qualification/voice ; reprise inter-harness à poursuivre.

### 30 novembre — réduction du délai de connexion vocale
Codex conserve son processus initialisé deux minutes entre dictées, sans garder
le micro, le fil ou la file occupés. Chaque capture garde un fil neuf et les
permissions voix. Mesures réelles : 5,134 s à froid puis 3,134 s à chaud ;
la négociation réseau reste nécessaire. Tests backend/PostgreSQL/navigateur et
voix humaine/silence qualifiés, preuves et limites dans docs/specs/DEMARRAGE-VOIX.md.

### 30 novembre — modes d’exécution et cohérence des vues
Livré : lecture seule/écriture du projet/YOLO, défaut global côté serveur et
surcharge de fil avec héritage ; mêmes permissions Codex pour ChatGPT/OpenAI API/
OpenRouter, budgets inchangés, credentials protégés. Modes figés dans les missions,
retour au profil adapté avec historique conservé. Une interruption avec effets
possibles expose une vérification et une clôture sans relance.
Navigation secondaire avec retour visible, correction du scroll hérité entre
pages, formulaires/listes/actions espacés et alignés. Accès Nora compact dans les
réglages/bibliothèques ; composeur complet dans QG/projets/conversations.
64 backend, 18 PostgreSQL, 14 suites UI et contrôles natifs qualifiés ; 36 vues
HTTPS sur quatre largeurs, preuves dans qualification/ui/execution-navigation.
Voix laissée en l’état à la demande de Jérôme.

### 30 novembre — lisibilité du chat et bibliothèque modale
Mode d’exécution en icône ; prompts en overlay avec recherche/onglets fixes et
retour au contexte d’origine. Textes agrandis, corps des bulles sur toute la largeur
sous l’avatar, métadonnées sans scroll et tokens abrégés k/m. CRUD, portée,
brouillons, liens directs et géométrie mobile/tablette/desktop testés. Assets seuls,
aucun changement des permissions ni du fonctionnement vocal.

### 30 novembre — composition compacte et projet d’une conversation
Polices/contraste conservés ; commandes du header uniformes, icônes carrées et
libellés courts, métadonnées sur une ligne sans scroll (modèle long en ellipse).
Composeur limité au fil ; nouvelle conversation en modal avec choix personnel ou
projet. Un fil personnel peut ensuite être associé à un projet depuis ses options.
Historique/brouillon conservés, aucun déplacement de fichiers. Association atomique
refusée pendant un run ou si le fil est déjà lié ailleurs ; reprise native avec
historique borné dans le workspace cible, anciennes missions inchangées.

### 30 novembre — dates numériques dans les bulles
Date JJ/MM HH:mm sur la même ligne que le nom, même format pour les copies
partagées ; fuseau conservé, datetime ISO accessible, date invalide rendue par un
tiret. Historique MCP renommé Conversations partagées, accès toujours en lecture
seule. Spec : docs/specs/DATE-COMPACTE-BULLES.md ; auto-revue :
docs/reviews/2026-11-30-date-bulles.md. Aucun changement de stockage ou de voix.

### 30 novembre — sauvegarde automatique des conversations MCP
Décision explicite : tous les fils du compte sont sauvegardés par défaut, y compris
les conversations locales préexistantes à la connexion. Le worker assure le scan et
le rattrapage sans onglet ni modèle. Outbox 008 par message avec compatibilité des
anciennes opérations, reprise idempotente, compte vérifié, titres/projets CAS.
Demandes échouées/en cours sauvegardées sans réponse fictive. Interface sans opt-in
par fil, une liste dédoublonnée ; les fils uniquement MCP restent consultables,
leur import/reprise moteur n’est pas encore livré. Connexion directe provisionne
la clé Conversations automatiquement sans rotation d’une clé existante.
66 backend, 20 PostgreSQL isolés, 14 suites UI puis parcours ciblés passent.
Spec : docs/specs/SYNCHRONISATION-AUTOMATIQUE-CONVERSATIONS.md ; auto-revue :
docs/reviews/2026-11-30-synchronisation-automatique.md. Preuves :
qualification/conversation-sync. Voix, fournisseurs et permissions inchangés.


### 30 novembre — brouillons et corbeille des conversations
Un fil sans message envoyé reste un brouillon réservé pour conserver son ID et ses
réglages ; il est absent des listes et de la sauvegarde MCP. Premier envoi : le même
fil devient visible et synchronisé. Les copies MCP déjà liées mais toujours vides
sont archivées avec contrôle de version et vérification de lastSequence=0.
Suppression confirmée depuis la liste ou les options, corbeille serveur et
restauration. Aucun fichier projet effacé ; le MCP propose un archivage, pas un
effacement définitif. Envoi/retry/ancien lien ne ressuscitent pas un fil supprimé.
Les demandes en cours ou à réconcilier bloquent sa suppression.
Spec : docs/specs/BROUILLONS-ET-SUPPRESSION-CONVERSATIONS.md ; auto-revue :
docs/reviews/2026-11-30-brouillons-corbeille.md ; preuves :
qualification/ui/conversation-trash. Migration 009 additive, outbox durable CAS.


### 30 novembre — profils Nora séparés et connexions
Choix explicite : profils séparés plutôt que comptes différents par service. Le
profil actif est commun à cette installation ; changer demande le mot de passe
du compte cible et invalide l'accès des anciens cookies. Nouveau profil sans
historique ni adoption des copies d'un autre compte, workspace personnel distinct.
Sessions/missions/corbeille/événements/reçus et outbox cloisonnés par PostgreSQL RLS ;
le gateway dérive la portée du compte authentifié, sans accepter celle du navigateur.
Profil historique conservé ; personnalité, mode par défaut et accès outils par
profil ; prompts et brouillons navigateur séparés. Fournisseurs et skills natifs
restent communs et sont indiqués comme tels. Ce ne sont pas des tenants système :
un mode YOLO reste une permission administrateur sur la machine.
Connexions réorganisées par service, lecture Nora intégrée aux cartes Projets et
Mémoire ; déconnexion locale et reconnexion/renouvellement de clé par modal. Les
données distantes et les clés des autres applications ne sont pas supprimées.
La sauvegarde des profils inactifs attend leur réactivation.
Spec : docs/specs/PROFILS-ET-CONNEXIONS.md ; auto-revue :
docs/reviews/2026-11-30-profils-connexions.md.


### 1 décembre — séparation complète des profils
Le profil vient de la session navigateur : plusieurs navigateurs peuvent utiliser
des comptes différents en même temps. Le changement ne déconnecte plus les autres.
Une intention de compte est vérifiée contre le cookie pour refuser les écritures
d'un onglet resté sur l'ancien profil. La liste n'expose que les comptes déjà
authentifiés dans ce navigateur. L'ancien pointeur global n'est plus utilisé.

CODEX_HOME, ChatGPT, clés API, fournisseur/modèle/fuseau par défaut, découverte et
activation des skills, installations et sessions vocales sont propres au compte.
Les nouveaux profils disposent d'une identité Unix et d'un home privé distincts,
sans copier les accès du profil initial. Worker et sauvegarde choisissent toujours
le propriétaire ; le suivi de reconnexion MCP est indépendant pour chaque compte.
Les ressources CPU/mémoire/concurrence et le binaire Codex restent communs.

Prompts, nom affiché, taille des textes, animations et conversations masquées sont
persistés côté serveur Nora par compte (API v1, révision du document et CAS par
prompt). Import des anciennes données locales sans écrasement des valeurs déjà
serveur, tombstones pour ne pas ressusciter un prompt supprimé, reçus idempotents,
modifications incertaines récupérables dans Réglages. Cache/drafts d'onglet séparés.
Ce stockage serveur ne réplique pas les clés ni les préférences entre plusieurs
installations Nora. Les fichiers AGENTS.md/SKILL.md restent des fichiers standards.
Spec : docs/specs/SEPARATION-COMPLETE-PROFILS.md ; revue :
docs/reviews/2026-12-01-separation-profils.md.


### 1 décembre — reprise exécutable des conversations MCP
Depuis une conversation du compte, « Poursuivre dans Nora » affiche un aperçu et
ouvre un fil lié à l'original, avec reçu stable après retry/perte de connexion.
Projet relu, workspace autorisé, modèle local et lecture seule initiale. Instantané
séparé des missions : 64 derniers messages, 64 000 caractères, dates conservées ;
les anciens messages ne sont pas publiés à nouveau. Système/outils/interrompus
exclus du contexte de reprise. Premier contexte natif restauré sans checkpoint.
Source vérifiée avant soumission et exécution ; pas de fusion implicite ou de bail
couvrant le run LLM. Pièces jointes non importées, original toujours consultable.
77 backend, 26 PostgreSQL, 18 suites UI et qualification native sans modèle réussis.
Parcours MCP réel synthétique qualifié puis archivé/nettoyé ; les 10 conversations
existantes et leurs 44 messages sont identiques au MCP. Sauvegardes privées et
déploiement coordonné, audit HTTPS 37 routes × 4 formats, QA révoquée.
Spec : docs/specs/REPRISE-CONVERSATIONS-MCP.md ; auto-revue :
docs/reviews/2026-12-01-reprise-conversations-mcp.md ; preuves :
qualification/conversation-import. Suite : agents/délégation selon le plan.


### 1 décembre — équipe de développement et délégation réelle
Sept spécialistes configurables par compte, dont Iris pour le design ; profils
AGENTS.md et sept skills standards dans teams/development. Nora reste seule en
conversation : outil de délégation, plan durable, enfants internes dans la file
commune, parent en attente sans slot puis synthèse avec rapports et limites.
Même modèle et permissions, aucun repli payant ; un lot de quatre demandes
indépendantes, pas de sous-délégation native ou de DAG arbitraire dans cette tranche.
Suivi en overlay, journal et confirmation avant clôture d'effets incertains,
annulation propagée. Enfants absents des conversations et sauvegardes MCP.
79 backend, 27 PostgreSQL, 20 suites UI ; cycle Worker simulé avec capacité un,
native sans génération, revue indépendante et correctifs. Sauvegardes privées,
déploiement et audit HTTPS37routes×4formats. Catalogue réel vérifié, QA révoquée ;
les 10 conversations/44 messages existants restent identiques au MCP.
Spec : docs/specs/DELEGATION-EQUIPE-DEV.md ; revue :
docs/reviews/2026-12-01-equipe-delegation.md. Routage/budgets/télémétrie ensuite.

## 1 décembre 2026 — routage et télémétrie

Modèle hérité, explicite ou gratuit strict par spécialiste ; aucun fallback payant.
Quotas fournis par Codex et dernier contexte transmis en overlay compact. Limites
par profil en départs de runs API/jour UTC, réservations transactionnelles,
tentatives lecture seule bornées et pauses fournisseur sur erreurs structurées.
Ce compteur ne garantit pas un budget monétaire. Spec :
docs/specs/ROUTAGE-QUOTAS-BUDGETS.md. Les routines et événements restent futurs.


## 1 décembre 2026 — tâches horaires
Horloge autonome, MCP stdio dédié, définitions/occurrences isolées par compte,
calendriers et fuseaux explicites. Rattrapage borné, aucune rafale/chevauchement,
outbox vers la file existante. Agent avec modèle propre sans modifier celui du
fil, ou résumé déterministe du dossier sans LLM. Pause, reprise, exécution
immédiate, archive et historique en overlay ; résultats non lus dans Nora.
Aucune routine utilisateur activée par l'installation. Lecture seule et un seul
script livré, sans shell libre, push ou événements à ce stade. Contrat :
docs/specs/TACHES-RECURRENTES.md.


Tranche événements internes : règles par profil dans Tâches → Règles et MCP,
fin logique de mission/conversation ou tâche vers tâche existante, tâches sans
minuteur, historique des refus et limites de causalité. Voir
[le contrat événementiel](docs/specs/EVENEMENTS-INTERNES.md). Workflows libres et nouveaux protocoles restent futurs.


2 décembre — Webhooks Standard/GitHub entrants : sources par profil, clés humaines
privées, signatures, déduplication et réception bornée vers règles/file existantes.
UI /taches onglet Webhooks, MCP lecture sans secrets. Métadonnées type/ID seulement ;
aucun corps transmis au modèle, pas d’abonnement externe créé automatiquement.
Voir docs/specs/WEBHOOKS-ENTRANTS.md.


2 décembre — Centre de notifications par profil et Web Push opt-in, PWA sans
cache privé, liens vers le bon fil, préférences et reprise bornée. Aucun message
de chat dans les alertes OS ; activation et test humain par appareil requis.
La validation sur téléphone réel reste distincte des tests synthétiques et
de l’acceptation par le fournisseur push. Voir docs/specs/NOTIFICATIONS-PUSH.md.


2 décembre — Correctif navigation : dernière destination prioritaire face aux
chargements retardés, suppression des redirections/formulaires tardifs, requête
Tâches/Règles alignée sur le contrat réel de la passerelle. Spécification et
régression navigateur : docs/specs/NAVIGATION-RELIABLE.md.


2 décembre — Reprise navigateur : une synchronisation de préférences refusée
ne doit pas être présentée comme une configuration moteur manquante. Les anciens
champs sont projetés vers le contrat actuel avec sauvegarde brute locale et
réconciliation des reçus, sans vider le navigateur. Voir
docs/specs/DEMARRAGE-PROFIL.md et docs/reviews/DEMARRAGE-PROFIL.md.


2 décembre — Décision : voix continue et interruptions laissées de côté à la
demande de Jérôme ; la dictée actuelle reste disponible. Priorité à la fiabilité
des conversations et à la coordination de l'équipe. Premier lot : suivi automatique
borné du travail délégué, modèle effectif visible, phases parent cohérentes et
préservation des rapports/brouillons. Voir docs/specs/SUIVI-EQUIPE-CONVERSATION.md.


2 décembre — Contrôles Onde approuvés puis intégrés au produit : ressources
compactes avec détails/limites séparés, focus ardoise, selects en sheets accessibles,
pagination des modèles séparée et nouvelle conversation avec projet facultatif
et recherche paginée. Les valeurs sont celles des services existants ; aucun
exemple du prototype ni champ de préférences ajouté. Voir
docs/specs/CONTROLES-ONDE-INTEGRATION.md.


3 décembre — Défilement des selects custom corrigé : viewport div scrollable
autour du fieldset, en-tête/recherche fixes. Clic sur le choix courant sans
écriture supplémentaire. Régression réelle molette, gestes tactiles CDP et
clavier jusqu’aux dernières options, y compris petite hauteur. Voir
docs/specs/SELECTS-DEFILEMENT.md et output/playwright/select-scroll.


3 décembre — Reprise des conversations consolidée : cache historique/pagination
conservés, gaps réseau rattrapés, flux d’événements sérialisés/dédupliqués et
réponses anciennes isolées du profil. Brouillon, pièces jointes de l’onglet, modèle
et lecture par fil préservés. Module de reprise online/visible sans écriture ;
retour réseau ne relance aucun message. Voir
docs/specs/REPRISE-LECTURES-CONVERSATIONS.md. Notifications OS restent une
qualification physique distincte ; voix continue/interruptions différées.

3 décembre — Ajout des MCP distants : bibliothèque privée par profil, authentification public/Bearer/OAuth PKCE, découverte et sélection explicite d’outils, portée projet, suspension/reconnexion/suppression en overlay. Courtier runtime indépendant des fournisseurs, permissions relues à chaque appel, journal durable et arrêt pour réconciliation d’une action incertaine. Aucun nouvel accès activé au déploiement. Première tranche HTTPS public Streamable HTTP ; stdio/réseaux privés, clients OAuth confidentiels et délégation de ces outils restent hors périmètre. Voir docs/specs/AJOUT-CONNEXIONS-MCP.md.

3 décembre — Unification demandée et intégrée : les MCP du compte et les ajouts distants partagent registre, transport, choix des outils et courtier. Les accès applicatifs utilisent ce même socle avec des méthodes fermées, sans dépendre des grants modèle. Reprise des quatre lectures historiques seulement, aucune autorisation supplémentaire ; clés du compte référencées sans copie, rotation/déconnexion invalidantes. Même overlay, inventaire sans doublon et garde anti-rollback vers les anciens opt-ins. Voir docs/specs/UNIFICATION-MCP.md.

## 3 décembre — onboarding et identité de l’assistante

Le compte MCP existant conserve ses accès et les profils configurés gardent leur accès direct. Nouveau parcours commun Compte → Fournisseur → Modèle → Identité, reprise par onglet sans secret et enregistrement des préférences confirmé avant succès final. Nom d’usage et avatar configurables par compte (Nora/portrait original par défaut), dans l’onboarding puis les Réglages. Le nom est transmis aux nouvelles missions ; les données utilisateur, identifiants techniques et spécialistes ne sont pas renommés. Design Onde maintenu ; audit structurel des 40 vues et vérifications métier séparées. Voir docs/specs/ONBOARDING-IDENTITE.md et docs/QUALIFICATION.md pour les preuves et limites.

## 3 décembre — profils et portraits
Quatre portraits de coordination Prisme/Sillage, chacun féminin et masculin ; Atlas/Alma/Zoé/Adam deviennent humanoïdes et les sept autres visages approuvés sont conservés. CRUD de spécialistes par compte en overlays, export AGENTS.md, retrait/restauration, guides et personnalités réellement utilisés dans les nouvelles délégations. Architecture et preuves : docs/architecture/CATALOGUE-AGENTS.md et docs/reviews/AGENTS-CRUD-ET-AVATARS.md.

## 3 décembre — intégration validée et audit
Humains et bots uniquement ; parité de la planche, Lin au carré noir et six choix Nora dont Prisme féminin. Menu partagé, retour/contextes explicites et modèle du fil distinct du défaut global ; audit40entrées×4formats et33suites métier qualifiés, derniers tests Prompts/identité/Onde/continuité repassés. Pas de nouvelle permission, connexion ou automatisation activée. Publication et preuves finales suivies dans docs/QUALIFICATION.md et output/playwright/global-audit ; tests physiques microphone/notifications toujours distincts.

Publication de ce lot confirmée en HTTPS :79assets vérifiés et160combinaisons vue/format, préférences réelles synthétiques nettoyées, inventaires et credentials existants préservés. Source c3e43ae ; preuves dans output/playwright/global-audit.


## 4 décembre — Nora dans Agents

Décision utilisateur : Nora reste l’agent principal, géré avec l’équipe. Fiches de profil avec identité modifiable et sections explicites ; personnalité, modèle et mode par défaut regroupés dans sa fiche. Réglages réservé au compte et à l’application. Les surcharges de conversation restent au fil. Les spécialistes peuvent restreindre le mode reçu sans élévation de droits ; la politique effective est figée dans le plan. Spécification : docs/specs/FICHES-AGENTS-UNIFIEES.md.

## 4 décembre — installation autonome sans domaine

Demande confirmée : commande distante qui télécharge l’installateur, les sources
GitHub et les dépendances/services ; Ubuntu22.04+ ; IP publique utilisable avant
d’avoir un domaine, puis adresse modifiable. HTTPS conservé pour voix, notifications
et cookies. Le dépôt privé conserve son authentification GitHub, sans clé dans URL.
Implémentation et premières qualifications dans docs/specs/INSTALLATION-UNE-COMMANDE.md ;
matrice native VM et publication du bootstrap suivies dans docs/QUALIFICATION.md.

Qualification obtenue : bootstrap téléchargeable, quatre VM natives Ubuntu22.04/
24.04/26.04 x64 et24.04ARM,19contrats root chacune, code et services réels sans
appel LLM. Installation de Node/Docker/Compose depuis zéro confirmée sur Ubuntu22
isolé ; HTTPS IP public vérifié séparément, sans changer l’origine du site de dev.
Adresse modifiable par nora-server, état et clés conservés. Mise à jour des
installations historiques et restauration complète restent des lots distincts.


## 4 décembre — dépôt public et script racine
Demande explicite : dépôt natiojerome/nora-codex-mobile public. install.sh est
versionné à sa racine et se télécharge depuis GitHub, sans serveur Nora préexistant
ni compte GitHub. Git/codeload évitent le quota REST anonyme partagé. Les forks
privés restent une variante explicite ; les données et credentials locaux ne sont
pas publiés. Voir docs/specs/DEPOT-PUBLIC-INSTALLATEUR.md pour le nouveau contrat.

## 7 décembre — MCP communs et noyau requis

Tous les serveurs MCP utilisent le même catalogue et le même panneau de gestion.
Projets, Mémoire et Conversations constituent le noyau obligatoire ; le Coffre et
les ajouts sont facultatifs. Obligation de connexion applicative distincte des
outils autorisés au modèle ; aucune permission supplémentaire automatique.
Les anciens profils restent utilisables et les accès essentiels manquants se
réparent lors d'une connexion explicite. Contrat et tests :
docs/specs/MCP-CORE-ET-INTERFACE.md ; auto-revue dans docs/reviews.

## 8 décembre — MCP et compte distincts

Menu, onglet et titre MCP alignés ; compte actif et changement de profil dans
Réglages. Cartes séparant nom, état, outils autorisés et portée ; URL dans les
détails, services essentiels et autres serveurs regroupés. Contrats et droits
conservés. Voir docs/specs/MCP-LISIBILITE-ET-COMPTE.md et docs/QUALIFICATION.md.

Suite demandée le8décembre : liste MCP unique avec recherche et segments
Tous/Essentiels/Facultatifs ; cartes compactes à icône, nom, état et nombre
d’outils. La configuration, les outils et leur portée restent accessibles dans
le dialog de gestion.
Contrat : docs/specs/MCP-COMPACTS-ET-FILTRES.md.

8décembre — ajout de Tout cocher/Tout décocher aux outils MCP. En recherche,
les commandes ciblent tous les résultats du filtre, y compris les pages masquées.
Choix individuels conservés ; prise d’effet après Enregistrer les accès. Plafond
existant de32outils inchangé. Contrat : docs/specs/MCP-SELECTION-GROUPEE.md.

8décembre — frontend publié sans références aux source maps exclues du déploiement.
Warnings404 DevTools corrigés sur les nouveaux chargements ; maps backend conservées.
Contrat et qualification : docs/specs/FRONTEND-SOURCE-MAPS.md et docs/QUALIFICATION.md.

8décembre — chat riche : Markdown GFM sécurisé, tableaux agrandissables/cartes,
code copiable, formulaires nora-ui(single/multiple/text) répondus dans le même fil
par reçus existants. Brouillons/pièces jointes conservés ; imports en lecture seule.
Consignes de présentation publiées dans le worker ; générations LLM non essayées
dans ce lot. Pas de nouveau port de fichiers locaux ni de support des demandes
Codex bloquantes. Contrat : docs/specs/CHAT-RICHE-ET-FORMULAIRES.md.

8décembre — copies ciblées du chat étendues aux inline/citations/tableaux ;
feedback et repli manuel si Clipboard refusé. Commandes/modèles en blocs copiables
dans les consignes worker. Zoom/images, fichiers locaux et projection de lecture
vocale restent des fonctions distinctes à réaliser. Voir docs/specs/CHAT-COPIE-ET-REVUE.md.

8 décembre — visionneuse du chat avec taille réelle/repli/téléchargement ;
explorateur de fichiers cité dans un fil, limité au workspace authentifié,
aperçu texte copiable et PDF confié au navigateur. Lecture vocale projetée sur
le rendu assaini et les libellés, sans commandes en bloc ni JSON de formulaire.
Qualification navigateur et service réel sans appel modèle ; limites documentées
dans docs/specs/CHAT-MEDIAS-FICHIERS-VOIX.md.

8 décembre — correction du parcours images/fichiers : véritables aperçus locaux
dans les bulles, toucher vers l’explorateur ; accès Fichiers au menu, sur desktop
et dans l’en-tête du fil. Panneau avec chemin navigable, filtre et choix des dossiers
autorisés par les conversations. Qualifié sur vrais fichiers/route binaire du site,
avec messages synthétiques et sans appel modèle. Le lot précédent se limitait à
une ouverture au clic et ne constituait pas cet aperçu intégré.
Contrat : docs/specs/CHAT-APERCUS-ET-EXPLORATEUR.md.

8 décembre — présentation des images et de l’explorateur reprise depuis les vrais
composants de /projects/nora : cartes à deux icônes, panneaux denses et aperçu dédié,
métadonnées réelles, compteur et retour conservant le filtre. Vérifications de
mesures, captures320/390/768/1440 et parcours sur fichiers réels du site. Cette
transposition visuelle remplace les premières présentations à boutons texte.
Contrat : docs/specs/CHAT-FIDELITE-NORA.md.

8 décembre — PDF intégré dans l’explorateur : lecteur PDF.js local chargé à la
demande, pages/zoom/ajustement et texte sélectionnable. Ouvrir dans le navigateur
et Télécharger restent accessibles, même si le lecteur interne échoue. Qualifié
sur PDF réel de huit pages et erreurs/cancellation, sans appel modèle. Remplace
la limite antérieure « PDF seulement dans le lecteur natif » pour ce parcours.
Contrat : docs/specs/LECTEUR-PDF-INTEGRE.md.

8 décembre — compatibilité PDF corrigée dans le worker lui-même : le helper
Promise.withResolvers est désormais partagé et exécuté avant le moteur dans chacun
des contextes. Test négatif puis positif, contrôle du vrai worker et vérification
sur le site avec l’API retirée dans les deux contextes. Le test antérieur ne couvrait
que Window. Contrat : docs/specs/PDF-COMPATIBILITE-WORKER.md.


## Renouvellement du frontend — 9 décembre 2026

Le build attribue une empreinte commune à l’entrée, aux modules JavaScript et aux
styles pour renouveler les ressources au rechargement. Les imports PDF différés
et leur worker reprennent cette version. La simulation d’un ancien gestionnaire
reproduit les onglets visibles mais inactifs ; une recharge du nouveau build les
rétablit. La cause exacte dans le navigateur signalé reste non confirmée.
[Contrat et limites](docs/specs/FRONTEND-VERSIONS-COHERENTES.md).


## Liens des sections Réglages — 9 décembre 2026

Général, Notifications et Système sont des liens avec leurs URLs et le contexte
de conversation. La sélection locale conserve les brouillons ; la navigation
native reste disponible si elle ne s’exécute pas. Ouverture dans un nouvel onglet,
clavier et géométrie conservés. [Contrat](docs/specs/LIENS-ONGLETS-REGLAGES.md).


## Sections Réglages : navigation directe — 9 décembre 2026

La sélection locale appelle directement le contrôleur, sans relais Window.
Général utilise /reglages, Notifications /reglages/notifications et Système
/reglages/systeme. Le chemin conserve la section après rechargement ; les anciennes
queries onglet restent compatibles. [Contrat](docs/specs/NAVIGATION-DIRECTE-SECTIONS-REGLAGES.md).

## Bibliothèque du compte — 9 décembre 2026

Skills natifs et ressources, agents actifs/archivés, associations, identité et
personnalités installation/projet sont sauvegardables dans le MCP privé /library.
File persistante, versions immuables, aperçu, conflits, point de retour, reprise
et ZIP portable. Service MCP publié ; restauration qualifiée entre deux bases et
deux homes Codex temporaires du même compte, sans génération. Client Nora publié ; première sauvegarde automatique du compte propriétaire
confirmée, liste/aperçu et onglets contrôlés en HTTPS sur mobile et desktop.
[Contrat](docs/specs/BIBLIOTHEQUE-COMPTE-SKILLS-AGENTS.md).

## Wallets dans l’app — 9 décembre 2026

Page /wallets dans Ton espace, catalogue et historique de sauvegardes via le MCP
Wallets du compte, adresses copiables et détails. Lecture publique filtrée ; aucune
clé privée, signature distante ou fausse valorisation. Contrat et critères dans
[Wallets dans Nora](docs/specs/WALLETS-DANS-NORA.md). Le service/admin seuls ne
constituent pas la livraison de cet écran ; publication et accès réels sont
vérifiés séparément dans la qualification.

La page Wallets est publiée dans l’app Nora : catalogue réel des 13 wallets du
compte actif vérifié en HTTPS, détails et sauvegardes lisibles dans l’app. Signature
et restauration des clés restent locales. Les autres accès et préférences sont
conservés ; aucune nouvelle permission modèle activée implicitement.

## Wallets lisibles et actifs — 9 décembre

Vue compacte nom/adresse/réseaux regroupés ; Voir détails ouvre une page d'actifs
et montants filtrables par réseau. Pannes séparées des soldes nuls, aucune fausse
valorisation. Lecture via le MCP, sans signature ou clé dans le navigateur.
[Contrat](docs/specs/WALLETS-ACTIFS.md).

### Wallets visuels et USD —9décembre2026

Livré : valeurs USD estimées en complément des quantités exactes, liste à badges
réseau/adresse abrégée copiable, détails de couverture repliés et filtres immédiats.
Cinq wallets actifs après archivage réversible de huit identités aux soldes
contrôlés nuls ; aucun effacement de clé/sauvegarde, aucune transaction. Un Solana
et Keepers conservés, deux comptes financés et AIOZ illisible maintenus. Prix
non universels : actifs sans cours marqués inconnus et totaux partiels. HTTPS
réel mobile/desktop et tests documentés dans QUALIFICATION.

### Création Wallets et actifs non nuls —10décembre2026

Livré : création EVM multi-réseaux/Solana via MCP, idempotente, clés chiffrées et
sauvegarde relue avant succès, restauration native qualifiée. Pas de signature
métier distante ni installation implicite du nouveau wallet dans le signataire.
Détail : tous les actifs détectés non nuls, tous réseaux par défaut. Huit wallets
vides supprimés du catalogue et stockage local courant sur demande ponctuelle ;
archives historiques chiffrées partagées conservées et cinq wallets maintenus.

## Saisie privée — 10 décembre 2026

La page Données privées (/prive) et ses formulaires sont publiés. Le modèle ne
reçoit que demande/statut/référence ; les réponses sont saisies hors chat.
Ponctuel en mémoire expirant, conservation chiffrée dans le Coffre MCP existant,
portées compte/projet/conversation, affichage/copie/CRUD après réauthentification.
Premier adaptateur : clé bearer d'une connexion MCP existante, résolue côté
serveur ; aucune copie du token dans la configuration de cette connexion.
44 routes produit. [Contrat et limites](docs/specs/SAISIE-PRIVEE.md).

## Archivage et libellés — 10 décembre 2026

Archiver/Désarchiver explicites dans les réglages, retour immédiat possible,
Archives retrouvables via URL stable et filtrées avant pagination sur le compte.
Les conversations vides restent accessibles dans les listes filtrées. Classement
sans suppression ni archivage de la copie distante ; corbeille distincte.
Titres, menus et actions des44routes revus : Activité/demandes, Réglages,
Fournisseurs, Pièces jointes, export limité au contexte annoncé, états et actions
inverses harmonisés. [Contrat](docs/specs/COHERENCE-LIBELLES-ARCHIVES.md).

## Revue de maintenance — 10 décembre 2026

Revue technique de l’app et des dix packages du serveur MCP : corrections ciblées
et tests synthétiques isolés, sans nouvel installateur ni appel de modèle réel.
Les corrections, preuves et limites restent dans
[la revue technique](docs/reviews/TECHNIQUE-2026-12-10.md).
[La revue design/UX](docs/reviews/DESIGN-UX-2026-12-10.md) est une proposition
priorisée, sans modification visuelle et sans présumer une validation utilisateur.

Suite de revue : reprise d’édition Vault par UUID de tentative, transmis par les
formulaires privés ; tests SQL des trois MCP et du portail complétés. Limites de
compatibilité et capacité du serveur de tests documentées dans
[la suite technique](docs/reviews/SUITES-TECHNIQUES-2026-12-10.md).
Les propositions de refonte/factorisation sont différées : priorité à la fiabilité.

Qualification Mail réelle : comptes IMAP/SMTP et refresh Gmail,58contrôles métier
isolés et aller-retour Nora→Nora vérifiés. OCR PDF scanné corrigé lorsque configuré,
qualifié hors réseau ; aucun OCR implicite d’image autonome ajouté.
Maintenance disque sans données supprimées ; extension proposée en attente d’accord.
[Rapport](docs/reviews/DISQUE-MAIL-2026-12-10.md).

WhatsApp, 10 décembre : réutilisation du MCP personnel existant dans le registre du
compte, avec secret conservé dans le coffre existant. Outils de lecture/envoi
raccordés ; statut réel contrôlé sans lire/envoyer de message. Pas de nouvel écran
WhatsApp ni qualification multi-utilisateur. Voir docs/reviews/WHATSAPP-2026-12-10.md.

WhatsApp dédié, 10 décembre : le simple raccordement au pont historique est
remplacé comme objectif par un véritable MCP administrable sur nora-mcps.
Service publié ; transition en attente de l’appairage du nouveau moteur, ancien
pont conservé. Voir docs/reviews/WHATSAPP-DEDIE-2026-12-10.md.

11 décembre — Reprise après coupure : suppression de l'assimilation systématique
entre mode écriture et action inconnue. Reprise de la même mission et de son plan,
retrouver le tour natif avant de poursuivre, budget de tentatives de l'installation
transmis au composeur. Arrêt manuel respecté et garde conservée pour une écriture
externe réellement sans résultat. Voir docs/specs/CONTINUE-AFTER-INTERRUPTION.md ;
preuves et état de publication distincts dans docs/QUALIFICATION.md.

11 décembre — Infrastructure V4 raccordée au compte Nora : accès Hetzner/OVH déjà
existants revalidés, MCP commun disponible pour Nora/Adam/Sacha ; anciens
connecteurs sans accès fournisseur désactivés, credentials conservés. Méthodes du
compte adaptées aux contrats V4. Sans nouvelle session OVH, achat ou modification
DNS/serveur. Voir docs/QUALIFICATION.md et l'auto-revue dédiée.

11 décembre — Correction de périmètre : Nora mobile utilise le serveur dédié
mcps.natio.re, pas Natio Connect V4. Le raccordement V4 était erroné et est retiré ;
Adam/Sacha et leurs méthodes sont restaurés, Hetzner/OVH dédiés réactivés. Leurs
accès fournisseur restent à configurer dans les dialogs privés du portail.

13 décembre — Entretien Codex : versions gérées côte à côte, qualification sans
LLM, activation uniquement sous garde à zéro travail et rollback. Timer natif
six heures/reprise différée une minute réellement installé sur les deux Nora.
Mobile activée0.177.4 et GPT-6.3 Astra annoncé ; classique différée pour travail
actif, aucune interruption forcée. Voir docs/specs/ENGINE-UPDATES.md et
l'auto-revue ENGINE-UPDATES-2026-12-13 ; pas d'upgrade applicatif automatique.

13 décembre — Cadence d'entretien ajustée sur demande : vérification des versions
une fois par jour (24h), activation différée toujours limitée aux moments libres.

## 13 décembre 2026 · Reprise et recherche

La revue du 13 décembre guide les lots de fiabilité, de fluidité et de reprise.
Le client vérifie un envoi incertain par reçu, utilise les filtres et révisions du
serveur, et propose une recherche des conversations et un suivi des plans.
Les références de documents proviennent des réponses du fil. Seule leur
ouverture confirme leur disponibilité. Installation native neuve, essais sur
téléphone physique et provenance complète des livrables restent à qualifier.
Voir [la réception](docs/reviews/RECEPTION-2026-12-13.md).
