> Référence actuelle : [interfaces détaillées et parcours](../interfaces-detaillees/README.md). Ce dossier conserve une étape antérieure du design.

# Nora — voix au centre, téléphone réel

Révision demandée par Jérôme : proportions téléphone respectées, moins de manipulation manuelle, voix comme entrée principale, contrôles rapides conservés. Le style QG studio reste retenu.

**Quatre vues individuelles corrigées** remplacent les principes d’accueil, de conversation vocale, de création de routine et de réglages du premier storyboard. Les autres planches du dossier `qg-complet` restent à décliner selon ces règles ; le PDF précédent n’est pas une version révisée complète.

## 1 — Accueil vocal

![01-accueil-vocal](01-accueil-vocal.png)

## 2 — Demande naturelle

![02-demande-vocale](02-demande-vocale.png)

## 3 — Résultat et contrôle rapide

![03-routine-par-la-voix](03-routine-par-la-voix.png)

## 4 — Réglages facultatifs

![04-reglages-rapides](04-reglages-rapides.png)

## Règles de parcours

- Parler ou écrire une intention doit suffire pour créer/mettre à jour projets, tâches, missions, routines et workflows dans le périmètre autorisé. Nora choisit les agents, les skills et le modèle adaptés et vérifie le résultat.
- Nora réutilise les informations déjà connues ; elle ne demande que les faits manquants qui changent réellement l’action. Pas de formulaire à remplir ni de validation redondante pour une action normale déjà autorisée.
- Un résultat reste visible et modifiable : résumé court, statut vérifié, accès aux détails à la demande, switches pause/activation et actions directes. Une carte de résultat ne prétend pas réussir avant confirmation du système.
- Les réglages manuels sont une alternative précise, pas le parcours obligé. Les tâches déterministes passent de préférence par scripts/services adaptés plutôt que des runs LLM répétés.
- La voix doit rester accessible dans tous les contextes. Une fois une session vocale démarrée par un geste utilisateur, on peut poursuivre naturellement ; indicateur micro explicite, coupure et arrêt immédiats, retour au texte. Ne pas promettre une écoute permanente en arrière-plan sur téléphone.
- Une seule vue principale sur téléphone ; documents et détails s’ouvrent en plein écran avec retour à la conversation. Les états voix/texte partagent le même contexte de travail.
- Le contexte et la progression doivent survivre à une déconnexion. Ne pas relancer une action externe d’issue inconnue sans la réconcilier. Les budgets et droits restent effectifs quel que soit le mode d’entrée.
- L’accès initial et les connexions externes peuvent nécessiter authentification/permission système ; la voix ne supprime pas ces étapes personnelles indispensables.

## Format et limites

Images générées avec imagegen intégré. Chaque vue correspond à un écran unique très vertical, proche du rapport 390 × 844, sans montage de six téléphones. Les dimensions réelles sont contrôlées dans `verification.json`. Cette vérification de proportions ne prouve pas encore la taille des cibles, le comportement du clavier, les safe areas ou le responsive réel : ils devront être testés dans la maquette interactive.

Les illustrations restent un peu plus présentes dans certains résultats générés que dans les briefs. Elles devront se réduire au clavier ouvert et au zoom de texte. La nouvelle navigation QG / Projets / Activité est proposée pour faciliter l’accès direct sans exposer toute la gestion technique ; elle n’est pas une nouvelle exigence exprimée par Jérôme.

Données et actions fictives : la routine affichée n’a pas été créée. Voix et accès aux différents fournisseurs restent à qualifier techniquement.

## Révision du catalogue précédent

| Domaines | Parcours principal révisé | Contrôles conservés |
| --- | --- | --- |
| Accueil/recherche | Demander le point ou retrouver une information à Nora | Recherche et accès direct |
| Projets/objectifs | Décrire le but, Nora prépare la structure et suit les étapes | Modifier le cap, priorités, archiver |
| Tâches/décisions | Dire le résultat voulu ; arbitrages dans la conversation | Accepter/refuser/modifier au toucher |
| Agents/file | Nora affecte et ordonnance automatiquement | Interrompre, annuler, priorité |
| Skills | Nora recherche, utilise, propose/crée selon le besoin | Activation, édition et versions |
| Routines/workflows | Décrire quand agir et le résultat attendu | Switch actif, pause, détail |
| Modèles/budgets | Routage automatique selon tâche et limites | Override explicite, plafonds |
| Connexions | Nora prépare la connexion, guide l’étape indispensable | Permissions et connexion explicites |
| Fichiers/mémoire | Demander de retrouver, classer, retenir ou corriger | Choix de fichier, correction, oubli |
| Moteur/portabilité | Demander diagnostic/export, Nora prépare le résultat vérifiable | Paramètres avancés et confirmations matérielles |
| Erreurs/reprises | Reprise automatique des erreurs temporaires dans les limites | Arrêt et décision si effet inconnu |
| Tablette/web | Même parcours vocal principal ; espace supplémentaire facultatif | Panneaux, navigation et réglages |
