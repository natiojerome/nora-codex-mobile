# Barres de filtres et actions communes

## État réel et périmètre
Les selects Projets/Mémoire sont remplacés par des boutons ; les libellés de leurs
champs et la grille Mémoire décalent les contrôles desktop. Les boutons Actualiser
sont dispersés entre le bas des listes, les compteurs et les barres. Conversations
utilise des actions bascule dans la liste ; Tout marquer comme lu est une action
isolée au début des résultats des notifications.

## Plan et contrats
1. Un bouton de rafraîchissement commun, icône 40 px, titre et nom accessibles,
   est placé dans l’en-tête avant Notifications. Réutiliser les handlers et états
   disabled existants : Projets/détails, Mémoire, Outils, Skills, MCP, Personnalité,
   Notifications, Automatisations, diagnostic moteur. Ne pas déplacer les actions
   spécifiques des dialogs (historique, quotas, explorateur, appareil).
2. En desktop ≥1100 px, champs, selects visibles, recherche et segments des barres
   ont une hauteur et un alignement communs. Les labels restent accessibles mais
   cachés visuellement en desktop. Mémoire : recherche, portée, type, recherche
   explicite sur une ligne si la largeur le permet. Préserver la structure mobile.
3. Conversations : barre de filtres Actives / Archives / Corbeille avec sélection
   aria-pressed, handlers explicites et même état métier ; trash reste dans l’URL,
   archives reste le réglage local existant. Aucun nouveau filtre serveur.
4. Notifications : Tout marquer comme lu dans la barre des filtres, désactivé si
   aucune non-lue, chargement ou absence de données. Le curseur through et le
   comportement du service restent identiques. Réglages reste dans la barre.

## Réception
Vérifier 320/390/768 et 1100/1280/1440/1920 avec résultats, libellés longs, listes
vides, sélection, erreurs et chargement. Aucun contrôle fictif. Tester effets
réels des handlers via services de qualification, lecture globale bornée par
through, restauration Corbeille et absence de duplication. Rafraîchissement unique
et même forme/placement sur chaque page raccordée, pas de déplacement dans les
dialogs. Contrôles dépôt, screenshots et auto-revue avant publication. Aucun
appel modèle nécessaire et aucun changement API/stockage.
