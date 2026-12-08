# Plan de développement après onboarding

> État courant au 8 décembre : voir [bilan et audit](BILAN-2026-12-08.md). Les tranches datées ci-dessous conservent leur contexte historique.

Proposition du 27 novembre 2026, fondée sur l’état du dépôt 5370073.
Jérôme confirme que la connexion fonctionne. Ce plan ne vaut pas réalisation
des lots ni autorisation de dépenses supplémentaires.

## Priorité de remise en état demandée ensuite par Jérôme

Avant tout nouveau raccordement : audit, spécification, nettoyage, tests et revue.
[Plan concret](plans/NETTOYAGE-UI.md) · [Spécification](specs/UI-OPERATIONNELLE.md).
Le produit expose désormais 33 routes utilisables ; le catalogue des 128 concepts
n’est plus un mode de l’application. La suite des lots ci-dessous constitue un
backlog, pas des actions déjà disponibles. Chaque tranche exige sa propre
spécification et ses critères de réception avant implémentation.

## Correction prioritaire : terminer l’onboarding

La connexion MCP seule ne termine pas l’installation. Le lot moteur ajoute le
choix ChatGPT/OpenAI API/OpenRouter, la connexion réelle, le catalogue natif,
le modèle/effort, le nom et le fuseau, puis une confirmation. Voir
[contrat, sécurité et limites](ENGINE-SETUP.md). Les demandes utilisent ces
réglages ; le routage automatique reste un lot distinct.

## Point de départ

Livré : compte MCP dans Nora, sessions privées, moteur Codex, file persistante,
annulation/reprise, interface Station claire et manifeste produit de 33 routes.
Projets, mémoire, conversations et coffre existent sur le serveur MCP, mais leur
utilisation effective par les agents reste à raccorder. Des interactions comme
Prompts et préférences sont encore locales ; les aperçus ont été retirés du produit.

Une installation par propriétaire, plusieurs appareils ; serveur MCP partagé
entre comptes. Pas d’import implicite des conversations Heart. Le core Codex CLI
reste intact. Réutiliser les modules et formats déjà approuvés.

## Règle de livraison

Développer par parcours complets : interface, commande API, état durable,
adaptateur, erreurs/reprises et preuves. Tenir la matrice des 128 vues à jour.
Chaque lot se clôt par une démonstration sur dev.natio.re, des tests adaptés,
la documentation et un petit commit sur main poussé sur GitHub.
Les développements et tests restent sur nora-dev ; capacité mesurée, pas
d’augmentation de machine ou d’abonnement sans décision distincte.

## Première tranche du lot 1 livrée — 27 novembre

ChatGPT choisi par Jérôme est connecté et une réponse réelle via la file est
qualifiée. Projets : liste/fiches/édition et objectifs/tâches/blocages/décisions
raccordés au MCP ; versions, reçu de création et erreurs contrôlés. Connexions
et lecture Conversations prêts après autorisation dédiée dans Nora.
La première discussion locale est corrigée et conserve la portée des Prompts.

Le lot 1 n’est pas terminé : restent association projet/workspace, nouveaux
fils/messages synchronisés avec baux et reprise, récupération locale minimale,
puis outils Mémoire/Coffre selon permissions. Voir PROJECTS-DATA.md.

## 1 — Retrouver ses données et préparer ses projets

Raccorder les clients MCP au compte connecté : découverte des outils, état des
connexions, permissions et réauthentification. Projets : liste, fiche, objectifs,
tâches, blocages, prochaine action ; création et rattachement à un workspace local
identifié par UUID. Conversations : nouveaux fils Nora et historique partagé,
avec la gestion des baux et reçus idempotents existants.

Distinguer données métier distantes, état des runs local et fichiers du workspace.
Préparer les réglages portables et leur résolution utilisateur/projet/conversation.
Les faits humains durables vont dans Mémoire ; les réglages explicites restent
typés et versionnés. Vérifier le contrat de synchronisation avant de déplacer
les Prompts et préférences actuellement locaux ; aucune perte silencieuse.

Validation : un projet créé apparaît après rechargement et sur un second appareil ;
un autre compte ne lit pas ses données. Une panne MCP est expliquée et n’efface rien.
Avant les premières données réelles et les écritures autonomes, qualifier un
minimum de sauvegarde locale chiffrée et de récupération ; les sauvegardes MCP
existantes restent actives. Le lot 9 industrialise la restauration complète.

## 2 — Une conversation réellement opérationnelle

Raccorder les outils MCP autorisés au moteur et à la bonne conversation/projet.
Flux progressif des réponses et des états, arrêt, reprise, relance, pièces jointes
et livrables. Lire/télécharger les résultats et retrouver le fil utile.
Les demandes de décision doivent fonctionner dans le chat, avec portée et durée
claires, et être appliquées dans le code avant exécution.

Conserver le composeur validé : voix, texte, pièces jointes, modèle, skills,
Prompts et réglages. Afficher les outils réellement disponibles. Bulles avec
auteur/date/actions et footer fournisseur/modèle/durée/tokens compact ;
contexte/quotas/reset uniquement à partir de données réellement reçues.

Validation : une demande agit sur un projet de test par les bons outils, produit
un résultat vérifiable, reste visible après fermeture du navigateur et reprend
sans doubler une action après coupure. Les données Heart restent inchangées.

## 3 — Modèles, fournisseurs, budgets et reprises

Distinguer le compte MCP des accès au moteur et aux fournisseurs LLM ; connecter
ces derniers via un parcours sécurisé dans Nora.
Configurer les fournisseurs hors du modèle, tester la connexion et exposer les
modèles/capacités réellement qualifiés avec l’adaptateur Codex. Choix manuel au
départ, puis profils économique/équilibré/exigeant et routage par besoins.
Qualifier explicitement les possibilités de changement de modèle dans un fil.

Compléter la file : limites globales et par fournisseur, priorités, attentes de
quota, backoff, pauses, annulation et reprise après redémarrage. Réserver les
ressources aussi aux futurs sous-agents. Les offres gratuites restent soumises à
leurs limites ; aucun basculement silencieux vers une option payante.
Un changement de fournisseur peut changer la destination des données : politique
explicite. Réconcilier les effets d’issue inconnue avant toute répétition.

Validation : une panne fournisseur ou un quota atteint n’entraîne ni perte de
mission, ni dépassement de capacité, ni nouvelle dépense hors plafond. Une
capacité ou une métrique absente reste inconnue, sans estimation inventée.

## 4 — Voix au centre

Capture, transcription et synthèse derrière des ports indépendants du fournisseur
de raisonnement. Premier parcours : parler → transcription éditable → demande
dans le même fil → réponse lisible et écoutable. Ensuite échanges continus,
interruption de la lecture, reprise et commandes de navigation/projet.
Retour texte et formulaires toujours accessibles.

États distincts : écoute, transcription, traitement, parole, interruption et
erreur. Tester sur le petit téléphone réel, clavier ouvert, réseau lent et coupé,
Bluetooth et changement d’app. Les contraintes du navigateur ou du mobile sont
qualifiées avant toute promesse de fonctionnement en arrière-plan.

Validation : dicter une demande liée à un projet et obtenir un résultat dans
Nora sans formulaire imposé ; le même parcours reste possible au clavier.

## 5 — Skills et agents spécialisés

Découvrir les skills locaux et afficher leur origine, portée et activation.
Réutiliser SKILL.md et AGENTS.md ; garder les réglages moteur séparés.
Prompts personnels, de projet et de conversation cohérents et synchronisés selon
le contrat choisi au lot 1.

Introduire les agents spécialisés progressivement : rôle, outils, modèle, budget,
objectif et critère de fin. Nora reste responsable du suivi et de la restitution.
Toute délégation passe par la capacité commune ; un parent qui attend ne bloque
pas ses enfants. Verrouiller ou isoler les écritures concurrentes des workspaces.
Créer des skills à partir de procédures répétées après recherche de l’existant,
avec qualification avant activation.

Validation : Nora délègue un travail de test, suit ses résultats et en restitue
la preuve. Un agent échoué ne devient pas une réussite ; aucun run parallèle ne
contourne les limites. Un skill reste lisible et réutilisable ailleurs.

## 6 — Routines et workflows événementiels

Mettre en œuvre le service d’automatisation indépendant et son MCP tels que
décrits dans AUTOMATISATIONS.md. Déclencheurs : horaires avec fuseau, événement
interne et webhook authentifié. Exécuteurs déterministes : scripts autorisés et
appels outils/API ; exécuteurs agents seulement si le travail le nécessite.

Commencer par des templates simples pour les modèles modestes. Définitions
versionnées, occurrence et tentative distinctes, déduplication, chevauchements,
rattrapage après panne, historiques, pause, lancement manuel et notifications.
L’ordonnanceur fonctionne sans navigateur ouvert et partage les limites des runs.

Validation : une tâche sans LLM fonctionne sans crédit modèle ; un événement
dupliqué ne produit pas deux effets. Redémarrage et changement d’heure testés.
Un déclenchement n’élargit jamais les autorisations.

## 7 — Mobile installé et notifications

Partager l’interface web avec une enveloppe Capacitor, puis raccorder permissions,
audio, pièces jointes et notifications aux adaptateurs natifs nécessaires.
Définir les notifications : résultat prêt, décision requise, panne, quota/reprise,
avec ouverture du bon projet/fil et choix de confidentialité.
Prévoir brouillon hors ligne et reconnexion sans renvoi aveugle.

Validation : app fermée, une notification conduit au bon écran et au bon compte.
Tests sur téléphone peu puissant, safe areas, clavier, accessibilité et reconnexion.
Android et iOS sont qualifiés séparément ; la distribution se décide à cette étape.

## 8 — Workspaces, Git et administration locale

Compléter les parcours fichiers/livrables, inspection de changements, Git et
sauvegarde du code sur GitHub selon une politique explicite. Accès au terminal
et écritures limités au workspace et aux permissions du run.
Exécution native ou conteneur par projet, avec limites et isolation ; aucun
conteneur n’est imposé à tous les projets.

Terminer les deux MCP locaux indépendants UFW et Caddy : mutations bornées,
aperçu concret, audit, verrous, idempotence, contrôle des effets et retour arrière.
Les droits dangereux sont appliqués par des exécuteurs dédiés, pas par un prompt.

Validation : travail sur un projet isolé sans accès aux secrets d’un autre ;
une opération réseau qualifiée ne coupe pas l’administration et peut être annulée.
Pas de mutation réelle proposée avant qualification de son retour arrière.

## 9 — Sauvegarde, restauration, installation et portabilité

Après stabilisation de la structure, raccorder les sauvegardes du harness :
état durable, profils, workspaces, fichiers, références MCP et secrets chiffrés.
GitHub conserve le code et les Markdown, pas les credentials ni toutes les données.
Les sauvegardes existantes du serveur MCP continuent pendant tous les lots.

Qualifier installation complète et mise à jour Ubuntu natives : Node, Codex,
Docker, PostgreSQL, Caddy et UFW en préservant l’existant. Tester retour de version,
restauration sur environnement vierge et rattachement maîtrisé des credentials.
Documenter les formats Nora et leurs versions, exports et points d’adaptation
pour changer de harness. Ne pas présenter les JSON internes comme des standards.

Validation : une restauration testée retrouve projets, fils, fichiers et travaux
en attente. Les effets d’issue inconnue restent à réconcilier après restauration.
Une installation vierge est testée dans un environnement autorisé, sans achat implicite.

## 10 — Revue complète avant V1

Auditer les 128 vues : service réel, données vides, chargement, erreur, hors ligne,
permissions, libellés, navigation, cibles tactiles et petit écran.
Remplacer progressivement les aperçus par des parcours qualifiés et retirer les
actions non implémentées de la navigation d’usage quotidien.

Tester quotidien et multi-projets, voix/texte, outils, sous-agents, automatisations,
notifications, quotas, coupures et restauration. Mesurer latence, mémoire,
concurrence et coûts avec scénarios et plafonds connus.

Validation : aucune fonction annoncée disponible sans preuve ; parcours de base
utilisable sur le téléphone réel ; erreurs et décisions compréhensibles sans
intervention dans un terminal d’administration.

## Jalons proposés

- Après 1–2 : Nora utilise les vrais projets et conversations du compte.
- Après 3–4 : première version quotidienne, vocale, configurable et résistante aux coupures.
- Après 5–6 : délégation et automatisations suivies, avec ou sans LLM.
- Après 7–10 : application mobile, exploitation, restauration et couverture V1 qualifiées.

Voix et mobile sont conçus dès les lots 1–2 ; leurs adaptateurs natifs ne doivent
pas imposer une refonte tardive. Les validations du lot 10 se font aussi à chaque
livraison. Les exigences de sécurité et de conservation des données s’appliquent
dès le lot 1, même si la sauvegarde complète est livrée au lot 9.

Prochaine tranche proposée : lot 1, en commençant par Projets et Conversations MCP,
puis raccordement des outils de mémoire/coffre selon des permissions explicites.
Aucune estimation calendaire n’est figée avant les premières intégrations réelles.
