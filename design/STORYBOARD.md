# Nora — storyboard visuel, direction 01

**Direction 01 rejetée par Jérôme** : trop application traditionnelle et « AI slop ». Les trois planches restent des archives et ne constituent pas une direction validée. Une direction 02 est en préparation : atelier personnel, typographie éditoriale, surfaces papier blanc et noir encre, accent vermillon, documents et correspondance au premier plan. Cette nouvelle direction reste à évaluer sur image.

Trois planches conceptuelles générées avec l’outil intégré imagegen le 26 novembre 2026. Pas de prototype interactif ni d’intégration au moteur. À la demande de Jérôme, la phase actuelle reste en images.

- [Le quotidien mobile](storyboard/01-quotidien-mobile.png) : accueil, conversation, projet, missions déléguées, décision et voix.
- [Tablette et web](storyboard/02-tablette-web.png) : navigation latérale et panneaux de travail/conversation simultanés ; changement de contexte mobile.
- [Capacités et reprises](storyboard/03-capacites-reprises.png) : skills, automatisations, routage/budget, attente de quota, connexions et mémoire.

Direction proposée : surfaces claires, bleu nuit et indigo, accents menthe/ambre pour les états, typographie lisible, composants arrondis, navigation principale accessible au pouce. La conversation vocale utilise un fond sombre distinct.

Ces planches montrent les scènes principales, pas tous les écrans définitifs. Les données, quotas, modèles, horaires, connexions et résultats représentés sont fictifs. Les noms de modèles visibles dans la planche web ne constituent ni une sélection ni une preuve de compatibilité. Les avatars humains de la première planche représentent des agents ; leur remplacement par des symboles de rôle évitera toute ambiguïté au développement. Les cases cochées et barres de la génération ne doivent pas signifier une mission terminée lorsqu’elle est encore en cours ; l’état explicite fera foi dans les composants définitifs.

## Inventaire des parcours à couvrir au design détaillé

| Domaine | Écrans et variantes à prévoir | Aperçu sur planche |
| --- | --- | --- |
| Accès | Connexion, session expirée, reconnexion, démarrage et raccordement du moteur | À dessiner |
| Aujourd’hui | Priorités, agenda, tâches personnelles, décisions et compte rendu | 01 |
| Projets | Liste/recherche, création, fiche, objectifs, jalons, blocages, prochaine action, réglages, archivage | Fiche 01 ; travail 02 |
| Conversations | Liste/recherche, nouvelle conversation, contexte global/projet, historique, reprise, branche, recherche et partage/export | Conversation 01/02 |
| Composition | Texte, pièces jointes, modèle, mode et effort, commandes disponibles, message pendant un run, interruption | Aperçu 01/02 |
| Voix | Démarrage, écoute, parole, transcription, interruption, micro coupé, choix de voix, arrêt | Conversation 01 |
| Voix — exceptions | Permission refusée, audio indisponible, réseau coupé, fonction non prise en charge | À dessiner |
| Décisions | Liste, détail avec portée/effets, acceptation, refus/modification et historique | Détail 01 |
| Tâches | Liste/agenda, création, détail, échéance, dépendances, réaffectation et suivi | Agenda 01 ; missions 02 |
| Agents | Catalogue, fiche de rôle, création/édition, skills et modèle affectés, délégations parent/enfants | Délégation 01 |
| File et runs | Actifs/en attente/terminés, priorité, capacité, détail, événements/outils, artefacts, coût, annulation | 01/03 |
| Reprises | Quota, panne, tentatives, reprise différée, changement de modèle, conflit de ressource, action d’issue inconnue à réconcilier | Quota 03 |
| Skills | Bibliothèque, recherche, lecture SKILL.md, ressources, ajout/import, création, édition, versions, activation par portée | Bibliothèque 03 |
| Automatisations | Liste, récurrence/fuseau, événement/filtre, éditeur de workflow et conditions, modèle/budget, essai, pause, historique et détail d’occurrence | Liste et aperçu de flux 03 |
| Modèles | Fournisseurs, connexion, catalogue et capacités, choix automatique/manuel, profils, règles de repli, qualification | Routage 03 |
| Coûts et quotas | Consommation API, quotas d’abonnement distincts, disponibilité inconnue, resets, budgets, alertes et limites configurables | Aperçu 03 |
| Outils/MCP | Liste, fiche, connexion, OAuth, permissions, activation par portée, erreur/reconnexion | Liste 03 |
| Fichiers | Navigation, import, aperçu, téléchargement, versions et rattachement au projet/conversation | Documents 01/02 |
| Mémoire | Liste, provenance/portée, recherche, création, correction, oubli et conflits | Aperçu 03 |
| Continuité | Export/import, sauvegarde/restauration, configuration du moteur, capacités et différences de harness | Aperçu 03 |
| Réglages | Profil, fuseau, apparence, accessibilité, notifications, appareils/sessions, autonomie et règles d’action | À dessiner |
| Notifications | Centre, résultat prêt, décision attendue, blocage, quota et préférences | Icônes 01/02 |
| Recherche globale | Projets, conversations, missions, fichiers et résultats vides | Barre 02 |
| Couverture CLI | Inventaire versionné, fonctions natives/adaptées/expérimentales/indisponibles, réglages avancés et diagnostics | Entrée « Voir les capacités » 03 |
| États transversaux | Vide, chargement, erreur, déconnexion, hors ligne, reprise, permission refusée, succès, confirmation sensible | Attente 01/03 ; reste à dessiner |

Chaque parcours devra être décliné selon le support : pile et feuilles sur mobile, panneaux adaptatifs sur tablette, navigation et contexte latéral sur ordinateur. Vérifier clavier, lecteurs d’écran, contraste, zoom, taille tactile et safe areas au stade interactif. La couverture de toutes les fonctions CLI ne sera acquise qu’après inventaire de la version effectivement retenue.
