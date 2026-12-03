# Matrice de l’audit des vues et parcours

Chaque entrée du manifeste est visitée à320/390/768/1440 ; les captures et mesures sont dans output/playwright/global-audit. Les entrées historiques peuvent normaliser leur URL ou ouvrir un overlay. S001/S006 reviennent à l’accueil lorsque le compte est déjà prêt ; S122 ouvre la création depuis la liste ; S121 ouvre le sélecteur du fil. Une entrée visitée n’est pas à elle seule une preuve de tous ses états métier.

Les huit endpoints indisponibles volontairement dans la fixture structurelle sont explicités dans browser-audit.json. Les suites ci-dessous couvrent séparément les données remplies, erreurs et reprises ; leur code reste sous tests/e2e. Les33suites incluent aussi isolation, import/sauvegarde, corbeille, capture vocale synthétique, contrôles et MCP.

| Entrée | Vue | Suites métier associées |
|---|---|---|
| S156 | Outils | capabilities |
| S155 | Notifications | notifications |
| S154 | Tâches | automations, event-rules, webhooks |
| S153 | Mémoire | memory |
| S152 | Personnalité Nora | personas |
| S151 | Skills | skills, skill-packages |
| S150 | Agents | dev-team, team-catalog, delegation |
| S001 | Bienvenue | onboarding, onboarding-identity |
| S002 | Premier démarrage | onboarding, onboarding-identity |
| S003 | Aujourd’hui | onde, navigation-races |
| S004 | Recherche globale | onde, navigation-races |
| S006 | Menu du QG | onde, navigation-races |
| S007 | Projets | remote-data, project-workspaces |
| S008 | Nouveau projet | remote-data, project-workspaces |
| S009 | Vue du projet | remote-data, project-workspaces |
| S010 | Objectifs et jalons | remote-data, project-workspaces |
| S011 | Blocages | remote-data, project-workspaces |
| S012 | Réglages du projet | remote-data, project-workspaces |
| S019 | Conversations | conversations, continuity, conversation-recovery, onde |
| S021 | Refonte accueil | conversations, continuity, conversation-recovery, onde |
| S037 | En cours et en file | delegation, onde |
| S039 | Détail d’un run | delegation, onde |
| S040 | Outils et journal | delegation, onde |
| S055 | Catalogue des modèles | engine-setup, conversations, controls-integration |
| S061 | Connexions MCP | mcp-connections, unified-mcp, connections-profiles |
| S079 | Profil et horaires | onboarding-identity, full-profile-isolation, onde |
| S083 | Appareils et sessions | onboarding-identity, full-profile-isolation, onde |
| S085 | Capacités du moteur | onboarding-identity, full-profile-isolation, onde |
| S089 | Export et changement | onboarding-identity, full-profile-isolation, onde |
| S109 | Prompts | onde, continuity, onboarding-identity |
| S110 | Créer un prompt | onde, continuity, onboarding-identity |
| S111 | Modifier un prompt | onde, continuity, onboarding-identity |
| S112 | Insérer un prompt | onde, continuity, onboarding-identity |
| S113 | Prompts actifs | onde, continuity, onboarding-identity |
| S115 | Ajouter du contenu | conversations, continuity, conversation-recovery, onde |
| S116 | Réglages de conversation | conversations, continuity, conversation-recovery, onde |
| S121 | Choisir le modèle | conversations, continuity, conversation-recovery, onde |
| S122 | Conversation vide | conversations, continuity, conversation-recovery, onde |
| S125 | Lien expiré | onboarding, onboarding-identity |
| S128 | Menu de conversation | conversations, continuity, conversation-recovery, onde |

## Détours supprimés
Modèle de conversation vers sélecteur du fil sans passage par les fournisseurs globaux ; ressources sans sélection vers leur liste ; accès directs Mémoire et Personnalité ; contexte des menus et Prompts issu du fil courant, pas du dernier fil mémorisé.

## Limites explicites
Tests navigateur et modèles synthétiques : aucune certification de tous les fournisseurs, pas de génération LLM ni de microphone physique. Notifications OS après verrouillage/fermeture/reprise réseau toujours en attente. L’export des demandes chargées reste explicitement partiel ; ce lot ne promet pas un export intégral de l’historique non chargé. Les capacités MCP non raccordées restent celles décrites dans leurs specs, sans nouveaux droits implicites.
