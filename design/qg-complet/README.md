> Référence actuelle : [interfaces détaillées et parcours](../interfaces-detaillees/README.md). Ce dossier conserve une étape antérieure du design.

# Nora — QG studio : storyboard complet

**Révision demandée après cette livraison :** Jérôme souhaite des proportions téléphone plus fidèles et une voix centrale avec minimum d’opérations manuelles. Voir les [quatre vues individuelles corrigées et les nouvelles règles de parcours](../voix-mobile/README.md). Le PDF et les planches ci-dessous restent la version précédente ; les 102 vues n’ont pas toutes été régénérées selon cette correction.

Direction retenue par Jérôme : QG studio, personnages illustrés adultes (planche 13). **18 planches, 102 vues : 96 mobiles et 6 adaptations tablette/ordinateur.** Les vues incluent pages, formulaires, panneaux et états. Génération et retouches avec imagegen intégré, à partir de la référence retenue.

[Ouvrir le PDF feuilletable](Nora-QG-storyboard.pdf) · [Télécharger les planches et l’inventaire](Nora-QG-planches.zip)

Images conceptuelles uniquement : pas de prototype interactif, aucune connexion réelle ni exécution démontrée. La couverture correspond au cadrage actuel ; elle ne certifie pas la parité avec toute version future de Codex CLI.

## Sommaire

| Planche | Domaine | Vues |
| --- | --- | --- |
| 01 | [Accueil et accès](planches/01-accueil-acces.png) | 6 |
| 02 | [Projets](planches/02-projets-rev2.png) | 6 |
| 03 | [Tâches et décisions](planches/03-taches-decisions.png) | 6 |
| 04 | [Conversations](planches/04-conversations.png) | 6 |
| 05 | [Conversation vocale](planches/05-voix.png) | 6 |
| 06 | [L’équipe et la délégation](planches/06-agents-rev2.png) | 6 |
| 07 | [File d’exécution et reprises](planches/07-file-runs-rev2.png) | 6 |
| 08 | [Skills](planches/08-skills.png) | 6 |
| 09 | [Automatisations](planches/09-automatisations.png) | 6 |
| 10 | [Modèles, fournisseurs et coûts](planches/10-modeles-budget-rev2.png) | 6 |
| 11 | [Connexions et outils](planches/11-connexions.png) | 6 |
| 12 | [Documents et fichiers](planches/12-fichiers.png) | 6 |
| 13 | [Mémoire et continuité](planches/13-memoire-rev2.png) | 6 |
| 14 | [Réglages et préférences](planches/14-reglages.png) | 6 |
| 15 | [Codex, capacités et portabilité](planches/15-moteur-portabilite-rev2.png) | 6 |
| 16 | [États particuliers](planches/16-etats.png) | 6 |
| 17 | [Tablette](planches/17-tablette.png) | 3 |
| 18 | [Ordinateur](planches/18-ordinateur.png) | 3 |

## Principes à conserver lors de la réalisation

- Une vue principale sur téléphone, composeur et actions principales en bas, retour conservant contexte et position. Le clavier doit réduire les illustrations et masquer la navigation secondaire si nécessaire.
- Navigation mobile stable : QG, Missions, Équipe ; les projets restent accessibles depuis QG et la recherche. Menu du QG pour les outils, skills et réglages.
- Les mascottes sont des rôles d’agents, pas des personnes. Illustrations compactes ou désactivables ; pas de monnaie, XP ou récompenses artificielles.
- Sur tablette/ordinateur, panneaux supplémentaires facultatifs. Pas de reproduction forcée du partage d’écran sur téléphone.
- Aucun plafond arbitraire de fichiers ou de projets. Budgets et concurrence explicites et configurables, respect des droits et limites héritées.
- Les prix, quotas, dates, résultats et connexions affichés sont des exemples fictifs. Les capacités moteur seront déterminées par qualification ; aucun statut visuel ne prouve une intégration.
- Vérifier l’accessibilité et l’usage tactile/avec clavier dans une future maquette interactive : ces images ne permettent pas de valider les interactions, les safe areas ou le responsive réel.

## Relecture et limites des images

Les images ont été relues et six planches ont reçu une correction ciblée : navigation, suppression d’une limite de fichiers inventée, suppression de pourcentages d’avancement inventés, budget autorisé, fuseau/souvenirs sensibles et capacités moteur à qualifier. Les fichiers `-rev2` sont les versions retenues dans ce dossier et dans le PDF ; les premières versions restent archivées.

Quelques simplifications de génération restent à résoudre au design interactif : certains intitulés ou illustrations secondaires varient ; certains écrans réunissent des états alternatifs (confirmation et état après annulation, par exemple) afin de les montrer sur la même planche. Ils ne devront pas coexister dans le même état réel. Le panneau d’historique des automatisations doit être une liste puis un détail en plein écran sur petit téléphone. Les capacités indisponibles restent explicitement expliquées.

Les images de formulaires montrent les champs importants ; les sections avancées restent repliables. Les briefs de l’inventaire décrivent la portée exacte des vues et font foi sur un détail généré contradictoire. Les menus et sous-menus ne sont pas une preuve d’implémentation.

## Toutes les planches et les vues

### 01 — Accueil et accès

![Accueil et accès](planches/01-accueil-acces.png)

- **01.1** — Bienvenue
- **01.2** — Premier démarrage
- **01.3** — Le QG
- **01.4** — Recherche globale
- **01.5** — Notifications
- **01.6** — Menu du QG

### 02 — Projets

![Projets](planches/02-projets-rev2.png)

- **02.1** — Tous les projets
- **02.2** — Nouveau projet
- **02.3** — Vue du projet
- **02.4** — Objectifs et jalons
- **02.5** — Blocages
- **02.6** — Réglages du projet

### 03 — Tâches et décisions

![Tâches et décisions](planches/03-taches-decisions.png)

- **03.1** — Mes tâches
- **03.2** — Agenda
- **03.3** — Créer une tâche
- **03.4** — Détail d’une tâche
- **03.5** — Décisions attendues
- **03.6** — Donner mon accord

### 04 — Conversations

![Conversations](planches/04-conversations.png)

- **04.1** — Les échanges
- **04.2** — Nouvel échange
- **04.3** — Avec Nora
- **04.4** — Nora travaille
- **04.5** — Options de saisie
- **04.6** — Historique et reprise

### 05 — Conversation vocale

![Conversation vocale](planches/05-voix.png)

- **05.1** — Démarrer la voix
- **05.2** — À l’écoute
- **05.3** — Nora répond
- **05.4** — Micro coupé
- **05.5** — Réglages voix
- **05.6** — Voix indisponible

### 06 — L’équipe et la délégation

![L’équipe et la délégation](planches/06-agents-rev2.png)

- **06.1** — L’équipe
- **06.2** — Fiche d’un agent
- **06.3** — Créer un rôle
- **06.4** — Confier une mission
- **06.5** — Travail délégué
- **06.6** — Vérifier le résultat

### 07 — File d’exécution et reprises

![File d’exécution et reprises](planches/07-file-runs-rev2.png)

- **07.1** — En cours et en file
- **07.2** — Capacité et priorités
- **07.3** — Détail d’un run
- **07.4** — Outils et journal
- **07.5** — Résultat disponible
- **07.6** — Reprise après coupure

### 08 — Skills

![Skills](planches/08-skills.png)

- **08.1** — Bibliothèque de skills
- **08.2** — Lire un skill
- **08.3** — Importer un skill
- **08.4** — Créer ou modifier
- **08.5** — Versions et validation
- **08.6** — Activation et portée

### 09 — Automatisations

![Automatisations](planches/09-automatisations.png)

- **09.1** — Les routines
- **09.2** — Créer une récurrence
- **09.3** — Créer un déclencheur
- **09.4** — Éditer un workflow
- **09.5** — Historique et essai
- **09.6** — Régler une étape

### 10 — Modèles, fournisseurs et coûts

![Modèles, fournisseurs et coûts](planches/10-modeles-budget-rev2.png)

- **10.1** — Catalogue des modèles
- **10.2** — Fiche modèle
- **10.3** — Choix automatique
- **10.4** — Budgets API
- **10.5** — Quotas abonnement
- **10.6** — Ajouter un fournisseur

### 11 — Connexions et outils

![Connexions et outils](planches/11-connexions.png)

- **11.1** — Mes connexions
- **11.2** — Ajouter un MCP
- **11.3** — Autorisation externe
- **11.4** — Droits et portée
- **11.5** — Tester la connexion
- **11.6** — Détail d’un outil

### 12 — Documents et fichiers

![Documents et fichiers](planches/12-fichiers.png)

- **12.1** — Mes fichiers
- **12.2** — Importer des fichiers
- **12.3** — Aperçu d’un document
- **12.4** — Versions et différences
- **12.5** — Rattacher ou déplacer
- **12.6** — Livrables et partage

### 13 — Mémoire et continuité

![Mémoire et continuité](planches/13-memoire-rev2.png)

- **13.1** — Les repères
- **13.2** — Source d’un souvenir
- **13.3** — Ajouter ou corriger
- **13.4** — Informations contradictoires
- **13.5** — Oublier un souvenir
- **13.6** — Contexte de reprise

### 14 — Réglages et préférences

![Réglages et préférences](planches/14-reglages.png)

- **14.1** — Profil et horaires
- **14.2** — Apparence
- **14.3** — Accessibilité
- **14.4** — Notifications et canaux
- **14.5** — Appareils et sessions
- **14.6** — Autonomie et limites

### 15 — Codex, capacités et portabilité

![Codex, capacités et portabilité](planches/15-moteur-portabilite-rev2.png)

- **15.1** — Capacités du moteur
- **15.2** — Commandes et modes
- **15.3** — Réglages avancés
- **15.4** — Diagnostics du moteur
- **15.5** — Export et changement
- **15.6** — Sauvegarde et restauration

### 16 — États particuliers

![États particuliers](planches/16-etats.png)

- **16.1** — Aucun projet
- **16.2** — Chargement
- **16.3** — Hors ligne
- **16.4** — Échec à reprendre
- **16.5** — Issue à vérifier
- **16.6** — Annuler ou reprendre

### 17 — Tablette

![Tablette](planches/17-tablette.png)

- **17.1** — QG tablette
- **17.2** — Projet tablette
- **17.3** — Portrait et clavier

### 18 — Ordinateur

![Ordinateur](planches/18-ordinateur.png)

- **18.1** — QG web
- **18.2** — Projet et conversation
- **18.3** — Gestion avancée
