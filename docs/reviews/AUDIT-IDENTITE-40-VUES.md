# Audit des vues — identité et onboarding

Contrôle structurel synthétique du 3 décembre 2026 : 40 vues, 320 et 1440 px, aucun débordement horizontal. Les services non nécessaires à l’identité sont volontairement indisponibles dans cette fixture ; les états métier remplis sont couverts séparément par les suites fonctionnelles. Les écrans contextuels sans sélection montrent leur état de choix, jamais un succès inventé. Le menu est un overlay mobile et une navigation persistante desktop.

[Rapport JSON](../../output/playwright/onboarding-identity/audit.json), [auto-revue](ONBOARDING-IDENTITE.md). L’onboarding est en plus testé à 390 et 768 px, avec erreurs et reprise ; les routes Compte/Configuration sont aussi vérifiées avant authentification/configuration, indépendamment de ce parcours déjà connecté.

| Vue | Fonction | État observé |
| --- | --- | --- |
| S156 | Outils | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S155 | Notifications | 320 : page / 1440 : page |
| S154 | Tâches | 320 : page / 1440 : page |
| S153 | Mémoire | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S152 | Personnalité Nora | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S151 | Skills | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S150 | Agents | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S001 | Bienvenue | 320 : page / 1440 : page |
| S002 | Premier démarrage | 320 : page / 1440 : page |
| S003 | Aujourd’hui | 320 : page / 1440 : page |
| S004 | Recherche globale | 320 : page / 1440 : page |
| S006 | Menu du QG | 320 : overlay / 1440 : page |
| S007 | Projets | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S008 | Nouveau projet | 320 : overlay / 1440 : overlay |
| S009 | Vue du projet | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S010 | Objectifs et jalons | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S011 | Blocages | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S012 | Réglages du projet | 320 : overlay ; erreur/prérequis explicite / 1440 : overlay ; erreur/prérequis explicite |
| S019 | Conversations | 320 : page / 1440 : page |
| S021 | Refonte accueil | 320 : page / 1440 : page |
| S037 | En cours et en file | 320 : page / 1440 : page |
| S039 | Détail d’un run | 320 : page / 1440 : page |
| S040 | Outils et journal | 320 : page / 1440 : page |
| S055 | Catalogue des modèles | 320 : page / 1440 : page |
| S061 | Connexions MCP | 320 : page ; erreur/prérequis explicite / 1440 : page ; erreur/prérequis explicite |
| S079 | Profil et horaires | 320 : page / 1440 : page |
| S083 | Appareils et sessions | 320 : page / 1440 : page |
| S085 | Capacités du moteur | 320 : page / 1440 : page |
| S089 | Export et changement | 320 : page / 1440 : page |
| S109 | Prompts | 320 : overlay / 1440 : overlay |
| S110 | Créer un prompt | 320 : overlay / 1440 : overlay |
| S111 | Modifier un prompt | 320 : overlay / 1440 : overlay |
| S112 | Insérer un prompt | 320 : overlay / 1440 : overlay |
| S113 | Prompts actifs | 320 : overlay / 1440 : overlay |
| S115 | Ajouter du contenu | 320 : overlay / 1440 : overlay |
| S116 | Réglages de conversation | 320 : overlay / 1440 : overlay |
| S121 | Choisir le modèle | 320 : page / 1440 : page |
| S122 | Conversation vide | 320 : overlay / 1440 : overlay |
| S125 | Lien expiré | 320 : page / 1440 : page |
| S128 | Menu de conversation | 320 : overlay / 1440 : overlay |
