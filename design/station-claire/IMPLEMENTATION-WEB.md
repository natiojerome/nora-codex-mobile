# Intégration web Station claire

**Les 128 vues sont maintenant accessibles dans l’application**, avec leurs composants HTML/CSS et les ressources approuvées. Les actions de navigation fonctionnent ; les fonctions métier dépendent des services réellement présents.

[Ouvrir le catalogue dans Nora](https://dev.natio.re/#/catalogue) · [Ouvrir la conversation](https://dev.natio.re/#/S021)

## Onboarding de compte MCP

S001 propose les formulaires de création et de connexion dans Nora ; le serveur
MCP valide le compte sans navigation externe pour l’utilisateur.
S002 continue avec le fournisseur, la connexion, le modèle/effort et les préférences,
puis confirme la configuration complète. S055/S060/S121 utilisent les mêmes composants
et API dans les réglages. [Captures du parcours moteur](web/engine-setup/README.md). Premier rattachement réservé
au lien privé ; reconnexion au même propriétaire sans rotation des clés.
[Captures compactes et enchaînement](web/onboarding/README.md) ·
[Contrat et limites](../../docs/ONBOARDING.md).
Les captures publiques d’accueil précédentes ci-dessous sont historiques ; le
site ouvre maintenant le parcours de compte. Les PDF globaux restent la série
de validation antérieure à ce raccordement.

## Projets et Connexions MCP

S007–S012 utilisent les vrais projets et leurs éléments. S061 découvre les
services et propose l’autorisation Conversations dans Nora ; S019 ajoute la
lecture de l’historique partagé après consentement. Les conversations locales
restent distinctes. [Captures](web/remote-data/README.md) · [Contrat](../../docs/PROJECTS-DATA.md).

## Ce qui fonctionne

- Session privée, conversations, demandes, réponses, historique chargé, journal et annulation sur l’API existante.
- Copier, relancer avec une nouvelle tentative, envoi idempotent repris après coupure et conservation du brouillon.
- Prompts créés/modifiés/insérés, prompts actifs et portée explicite, conservés sur cet appareil. Insertion sans envoi automatique.
- Fichiers texte joints au message (maximum 4 × 100 Ko), renommage et archivage/restauration locaux, export des demandes chargées, préférences d’affichage.
- Adaptation mobile/tablette/web, en-tête commun, drone, footer des bulles à quatre champs et compteurs compacts.

## Limites explicites

38 vues sont liées aux API existantes, 16 à des interactions locales et 15 affichent des états réels ou les limites disponibles. **59 vues restent des aperçus clairement marqués**, car leurs services ne sont pas encore raccordés. Toutes restent accessibles pour revoir les parcours sans annoncer de faux succès.

Voix et images, outils MCP pour le LLM, agents, routines, workflows, routage avancé et administration distante ne sont pas activés par cette intégration visuelle. Le fournisseur et le modèle par défaut sont configurés dans Nora et enregistrés sur le serveur. Le contexte, les quotas et les tokens non remontés restent non communiqués ; une sélection ne constitue pas une preuve d’exécution du modèle. La durée affichée est le temps création → dernière mise à jour, attente comprise ; le détail le précise.

Le mode maquette `?design=1` est disponible pour chaque vue, y compris celles déjà raccordées ; les données d’exemple et les limites sont indiquées. Ce mode ne soumet aucune mission ni configuration à un service. Les Prompts et préférences locaux ne sont pas une synchronisation de mémoire ou de données MCP.

## Captures de l’interface déployée

- [Accueil public](web/live-public.png)
- [Conversation privée vide](web/live-conversation.png)
- [Conversation en mode maquette](web/live-design.png)
- [Menu](web/live-menu.png)
- [Réglages de conversation](web/live-settings.png)
- [Prompts](web/live-prompts.png)
- [Web sur ordinateur](web/live-desktop.png)

Les captures privées sont prises dans une session de qualification séparée et une conversation vide. Aucun historique privé de l’utilisateur n’est exporté dans ces images.

## Correspondance des 128 vues

| ID | Écran | Intégration | Interface | Maquette |
|---|---|---|---|---|
| S001 | Bienvenue | API compte MCP | [Ouvrir](https://dev.natio.re/#/S001) | [Voir](https://dev.natio.re/#/S001?design=1) |
| S002 | Premier démarrage | API compte MCP | [Ouvrir](https://dev.natio.re/#/S002) | [Voir](https://dev.natio.re/#/S002?design=1) |
| S003 | Le QG | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S003) | [Voir](https://dev.natio.re/#/S003?design=1) |
| S004 | Recherche globale | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S004) | [Voir](https://dev.natio.re/#/S004?design=1) |
| S005 | Notifications | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S005) | [Voir](https://dev.natio.re/#/S005?design=1) |
| S006 | Menu du QG | État réel / limites | [Ouvrir](https://dev.natio.re/#/S006) | [Voir](https://dev.natio.re/#/S006?design=1) |
| S007 | Tous les projets | API données MCP | [Ouvrir](https://dev.natio.re/#/S007) | [Voir](https://dev.natio.re/#/S007?design=1) |
| S008 | Nouveau projet | API données MCP | [Ouvrir](https://dev.natio.re/#/S008) | [Voir](https://dev.natio.re/#/S008?design=1) |
| S009 | Vue du projet | API données MCP | [Ouvrir](https://dev.natio.re/#/S009) | [Voir](https://dev.natio.re/#/S009?design=1) |
| S010 | Objectifs et jalons | API données MCP | [Ouvrir](https://dev.natio.re/#/S010) | [Voir](https://dev.natio.re/#/S010?design=1) |
| S011 | Blocages | API données MCP | [Ouvrir](https://dev.natio.re/#/S011) | [Voir](https://dev.natio.re/#/S011?design=1) |
| S012 | Réglages du projet | API données MCP | [Ouvrir](https://dev.natio.re/#/S012) | [Voir](https://dev.natio.re/#/S012?design=1) |
| S013 | Mes tâches | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S013) | [Voir](https://dev.natio.re/#/S013?design=1) |
| S014 | Agenda | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S014) | [Voir](https://dev.natio.re/#/S014?design=1) |
| S015 | Créer une tâche | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S015) | [Voir](https://dev.natio.re/#/S015?design=1) |
| S016 | Détail d’une tâche | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S016) | [Voir](https://dev.natio.re/#/S016?design=1) |
| S017 | Décisions attendues | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S017) | [Voir](https://dev.natio.re/#/S017?design=1) |
| S018 | Donner mon accord | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S018) | [Voir](https://dev.natio.re/#/S018?design=1) |
| S019 | Conversations | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S019) | [Voir](https://dev.natio.re/#/S019?design=1) |
| S020 | Nouvel échange | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S020) | [Voir](https://dev.natio.re/#/S020?design=1) |
| S021 | Refonte accueil | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S021) | [Voir](https://dev.natio.re/#/S021?design=1) |
| S022 | Nora travaille | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S022) | [Voir](https://dev.natio.re/#/S022?design=1) |
| S023 | Options de saisie | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S023) | [Voir](https://dev.natio.re/#/S023?design=1) |
| S024 | Historique et reprise | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S024) | [Voir](https://dev.natio.re/#/S024?design=1) |
| S025 | Démarrer la voix | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S025) | [Voir](https://dev.natio.re/#/S025?design=1) |
| S026 | À l’écoute | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S026) | [Voir](https://dev.natio.re/#/S026?design=1) |
| S027 | Nora répond | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S027) | [Voir](https://dev.natio.re/#/S027?design=1) |
| S028 | Micro coupé | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S028) | [Voir](https://dev.natio.re/#/S028?design=1) |
| S029 | Réglages voix | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S029) | [Voir](https://dev.natio.re/#/S029?design=1) |
| S030 | Voix indisponible | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S030) | [Voir](https://dev.natio.re/#/S030?design=1) |
| S031 | L’équipe | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S031) | [Voir](https://dev.natio.re/#/S031?design=1) |
| S032 | Fiche d’un agent | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S032) | [Voir](https://dev.natio.re/#/S032?design=1) |
| S033 | Créer un rôle | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S033) | [Voir](https://dev.natio.re/#/S033?design=1) |
| S034 | Confier une mission | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S034) | [Voir](https://dev.natio.re/#/S034?design=1) |
| S035 | Travail délégué | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S035) | [Voir](https://dev.natio.re/#/S035?design=1) |
| S036 | Vérifier le résultat | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S036) | [Voir](https://dev.natio.re/#/S036?design=1) |
| S037 | En cours et en file | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S037) | [Voir](https://dev.natio.re/#/S037?design=1) |
| S038 | Capacité et priorités | État réel / limites | [Ouvrir](https://dev.natio.re/#/S038) | [Voir](https://dev.natio.re/#/S038?design=1) |
| S039 | Détail d’un run | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S039) | [Voir](https://dev.natio.re/#/S039?design=1) |
| S040 | Outils et journal | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S040) | [Voir](https://dev.natio.re/#/S040?design=1) |
| S041 | Résultat disponible | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S041) | [Voir](https://dev.natio.re/#/S041?design=1) |
| S042 | Reprise après coupure | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S042) | [Voir](https://dev.natio.re/#/S042?design=1) |
| S043 | Bibliothèque de skills | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S043) | [Voir](https://dev.natio.re/#/S043?design=1) |
| S044 | Lire un skill | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S044) | [Voir](https://dev.natio.re/#/S044?design=1) |
| S045 | Importer un skill | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S045) | [Voir](https://dev.natio.re/#/S045?design=1) |
| S046 | Créer ou modifier | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S046) | [Voir](https://dev.natio.re/#/S046?design=1) |
| S047 | Versions et validation | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S047) | [Voir](https://dev.natio.re/#/S047?design=1) |
| S048 | Activation et portée | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S048) | [Voir](https://dev.natio.re/#/S048?design=1) |
| S049 | Les routines | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S049) | [Voir](https://dev.natio.re/#/S049?design=1) |
| S050 | Créer une récurrence | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S050) | [Voir](https://dev.natio.re/#/S050?design=1) |
| S051 | Créer un déclencheur | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S051) | [Voir](https://dev.natio.re/#/S051?design=1) |
| S052 | Éditer un workflow | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S052) | [Voir](https://dev.natio.re/#/S052?design=1) |
| S053 | Historique et essai | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S053) | [Voir](https://dev.natio.re/#/S053?design=1) |
| S054 | Régler une étape | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S054) | [Voir](https://dev.natio.re/#/S054?design=1) |
| S055 | Catalogue des modèles | API fournisseur / Codex | [Ouvrir](https://dev.natio.re/#/S055) | [Voir](https://dev.natio.re/#/S055?design=1) |
| S056 | Fiche modèle | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S056) | [Voir](https://dev.natio.re/#/S056?design=1) |
| S057 | Choix automatique | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S057) | [Voir](https://dev.natio.re/#/S057?design=1) |
| S058 | Budgets API | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S058) | [Voir](https://dev.natio.re/#/S058?design=1) |
| S059 | Quotas abonnement | État réel / limites | [Ouvrir](https://dev.natio.re/#/S059) | [Voir](https://dev.natio.re/#/S059?design=1) |
| S060 | Ajouter un fournisseur | API fournisseur / Codex | [Ouvrir](https://dev.natio.re/#/S060) | [Voir](https://dev.natio.re/#/S060?design=1) |
| S061 | Mes connexions | API données MCP | [Ouvrir](https://dev.natio.re/#/S061) | [Voir](https://dev.natio.re/#/S061?design=1) |
| S062 | Ajouter un MCP | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S062) | [Voir](https://dev.natio.re/#/S062?design=1) |
| S063 | Autorisation externe | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S063) | [Voir](https://dev.natio.re/#/S063?design=1) |
| S064 | Droits et portée | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S064) | [Voir](https://dev.natio.re/#/S064?design=1) |
| S065 | Tester la connexion | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S065) | [Voir](https://dev.natio.re/#/S065?design=1) |
| S066 | Détail d’un outil | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S066) | [Voir](https://dev.natio.re/#/S066?design=1) |
| S067 | Mes fichiers | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S067) | [Voir](https://dev.natio.re/#/S067?design=1) |
| S068 | Importer des fichiers | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S068) | [Voir](https://dev.natio.re/#/S068?design=1) |
| S069 | Aperçu d’un document | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S069) | [Voir](https://dev.natio.re/#/S069?design=1) |
| S070 | Versions et différences | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S070) | [Voir](https://dev.natio.re/#/S070?design=1) |
| S071 | Rattacher ou déplacer | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S071) | [Voir](https://dev.natio.re/#/S071?design=1) |
| S072 | Livrables et partage | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S072) | [Voir](https://dev.natio.re/#/S072?design=1) |
| S073 | Les repères | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S073) | [Voir](https://dev.natio.re/#/S073?design=1) |
| S074 | Source d’un souvenir | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S074) | [Voir](https://dev.natio.re/#/S074?design=1) |
| S075 | Ajouter ou corriger | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S075) | [Voir](https://dev.natio.re/#/S075?design=1) |
| S076 | Informations contradictoires | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S076) | [Voir](https://dev.natio.re/#/S076?design=1) |
| S077 | Oublier un souvenir | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S077) | [Voir](https://dev.natio.re/#/S077?design=1) |
| S078 | Contexte de reprise | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S078) | [Voir](https://dev.natio.re/#/S078?design=1) |
| S079 | Profil et horaires | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S079) | [Voir](https://dev.natio.re/#/S079?design=1) |
| S080 | Apparence | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S080) | [Voir](https://dev.natio.re/#/S080?design=1) |
| S081 | Accessibilité | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S081) | [Voir](https://dev.natio.re/#/S081?design=1) |
| S082 | Notifications et canaux | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S082) | [Voir](https://dev.natio.re/#/S082?design=1) |
| S083 | Appareils et sessions | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S083) | [Voir](https://dev.natio.re/#/S083?design=1) |
| S084 | Autonomie et limites | État réel / limites | [Ouvrir](https://dev.natio.re/#/S084) | [Voir](https://dev.natio.re/#/S084?design=1) |
| S085 | Capacités du moteur | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S085) | [Voir](https://dev.natio.re/#/S085?design=1) |
| S086 | Commandes et modes | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S086) | [Voir](https://dev.natio.re/#/S086?design=1) |
| S087 | Réglages avancés | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S087) | [Voir](https://dev.natio.re/#/S087?design=1) |
| S088 | Diagnostics du moteur | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S088) | [Voir](https://dev.natio.re/#/S088?design=1) |
| S089 | Export et changement | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S089) | [Voir](https://dev.natio.re/#/S089?design=1) |
| S090 | Sauvegarde et restauration | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S090) | [Voir](https://dev.natio.re/#/S090?design=1) |
| S091 | Aucun projet | État réel / limites | [Ouvrir](https://dev.natio.re/#/S091) | [Voir](https://dev.natio.re/#/S091?design=1) |
| S092 | Chargement | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S092) | [Voir](https://dev.natio.re/#/S092?design=1) |
| S093 | Hors ligne | État réel / limites | [Ouvrir](https://dev.natio.re/#/S093) | [Voir](https://dev.natio.re/#/S093?design=1) |
| S094 | Échec à reprendre | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S094) | [Voir](https://dev.natio.re/#/S094?design=1) |
| S095 | Issue à vérifier | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S095) | [Voir](https://dev.natio.re/#/S095?design=1) |
| S096 | Annuler ou reprendre | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S096) | [Voir](https://dev.natio.re/#/S096?design=1) |
| S097 | Accueil vocal corrigé | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S097) | [Voir](https://dev.natio.re/#/S097?design=1) |
| S098 | Parler à Nora | État réel / limites | [Ouvrir](https://dev.natio.re/#/S098) | [Voir](https://dev.natio.re/#/S098?design=1) |
| S099 | Routine créée par la voix | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S099) | [Voir](https://dev.natio.re/#/S099?design=1) |
| S100 | Réglages rapides | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S100) | [Voir](https://dev.natio.re/#/S100?design=1) |
| S101 | Tablette · QG paysage | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S101) | [Voir](https://dev.natio.re/#/S101?design=1) |
| S102 | Tablette · projet | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S102) | [Voir](https://dev.natio.re/#/S102?design=1) |
| S103 | Tablette · portrait | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S103) | [Voir](https://dev.natio.re/#/S103?design=1) |
| S104 | Tablette · clavier de secours | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S104) | [Voir](https://dev.natio.re/#/S104?design=1) |
| S105 | Web · accueil | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S105) | [Voir](https://dev.natio.re/#/S105?design=1) |
| S106 | Web · projet et voix | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S106) | [Voir](https://dev.natio.re/#/S106?design=1) |
| S107 | Web · workflow | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S107) | [Voir](https://dev.natio.re/#/S107?design=1) |
| S108 | Web · file et modèles | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S108) | [Voir](https://dev.natio.re/#/S108?design=1) |
| S109 | Prompts | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S109) | [Voir](https://dev.natio.re/#/S109?design=1) |
| S110 | Créer un prompt | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S110) | [Voir](https://dev.natio.re/#/S110?design=1) |
| S111 | Modifier un prompt | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S111) | [Voir](https://dev.natio.re/#/S111?design=1) |
| S112 | Insérer un prompt | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S112) | [Voir](https://dev.natio.re/#/S112?design=1) |
| S113 | Prompts actifs | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S113) | [Voir](https://dev.natio.re/#/S113?design=1) |
| S114 | Portée d’un prompt | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S114) | [Voir](https://dev.natio.re/#/S114?design=1) |
| S115 | Ajouter du contenu | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S115) | [Voir](https://dev.natio.re/#/S115?design=1) |
| S116 | Réglages de conversation | État réel / limites | [Ouvrir](https://dev.natio.re/#/S116) | [Voir](https://dev.natio.re/#/S116?design=1) |
| S117 | Détail du contexte | État réel / limites | [Ouvrir](https://dev.natio.re/#/S117) | [Voir](https://dev.natio.re/#/S117?design=1) |
| S118 | Détail des quotas | État réel / limites | [Ouvrir](https://dev.natio.re/#/S118) | [Voir](https://dev.natio.re/#/S118?design=1) |
| S119 | Détail de la réponse | État réel / limites | [Ouvrir](https://dev.natio.re/#/S119) | [Voir](https://dev.natio.re/#/S119?design=1) |
| S120 | Relancer une demande | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S120) | [Voir](https://dev.natio.re/#/S120?design=1) |
| S121 | Choisir le modèle | API fournisseur / Codex | [Ouvrir](https://dev.natio.re/#/S121) | [Voir](https://dev.natio.re/#/S121?design=1) |
| S122 | Conversation vide | API missions / sessions | [Ouvrir](https://dev.natio.re/#/S122) | [Voir](https://dev.natio.re/#/S122?design=1) |
| S123 | Données non communiquées | État réel / limites | [Ouvrir](https://dev.natio.re/#/S123) | [Voir](https://dev.natio.re/#/S123?design=1) |
| S124 | Fournisseurs de voix | Aperçu — service absent | [Ouvrir](https://dev.natio.re/#/S124) | [Voir](https://dev.natio.re/#/S124?design=1) |
| S125 | Lien expiré | État réel / limites | [Ouvrir](https://dev.natio.re/#/S125) | [Voir](https://dev.natio.re/#/S125?design=1) |
| S126 | Aperçu public | État réel / limites | [Ouvrir](https://dev.natio.re/#/S126) | [Voir](https://dev.natio.re/#/S126?design=1) |
| S127 | Commandes de conversation | État réel / limites | [Ouvrir](https://dev.natio.re/#/S127) | [Voir](https://dev.natio.re/#/S127?design=1) |
| S128 | Menu de conversation | Sur cet appareil | [Ouvrir](https://dev.natio.re/#/S128) | [Voir](https://dev.natio.re/#/S128?design=1) |

## Sources et qualification

Le frontend importe à la construction le catalogue, les styles, les SVG et les ressources depuis `design/station-claire/renderer/`. Les styles inline des maquettes deviennent des classes dans un fichier CSS pour conserver la CSP sans unsafe-inline. Le moteur et ses secrets restent côté serveur.

Sources : `apps/web/src/catalog.ts`, `router.ts`, `state.ts`, `components.ts`, `pages.ts`, `actions.ts`, `store.ts`, `preview.ts` et `main.ts`. Les vues avec données réelles ne réutilisent jamais les valeurs fictives du mode maquette.

Commandes : `npm run check`, `npm run format:check`, `npm run build`, `npm test`, puis `npm run test:ui` (Chromium installé). L’essai UI utilise des fixtures isolées, jamais de modèle réel. La qualification HTTPS séparée est `node tests/e2e/station-live.mjs`, lien QA éventuel sur stdin. Déploiement statique atomique : `python3 deploy/ubuntu/deploy-web.py` sous root, après construction par le propriétaire du code. Les anciennes releases, services, volumes et sessions sont conservés.
