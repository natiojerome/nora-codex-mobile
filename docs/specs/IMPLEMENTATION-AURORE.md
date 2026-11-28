# Implémentation Aurore v2 et avatars
## État réel et périmètre
Frontend TypeScript natif, 33 routes, auth MCP et ressources conversations durables,
projets MCP, modèles par fil/défaut, prompts locaux, pièces jointes texte et voix
déjà raccordés. Conserver ces contrats, erreurs et états de chargement.
Aurore v2 validée et Nora Synthétique sont les références. Pas de remplacement
du produit par des données de démonstration. Les modules non raccordés des
planches restent absents du menu ; Personnages est un catalogue visuel explicite,
pas une annonce d’exécutants opérationnels.

## Plan
1. Atlas des 12 portraits, Nora Synthétique, composant avatar réutilisable.
2. Thème lumineux autonome, chrome compact, sous-titres réels, suppression
   navigation basse, menu overlay regroupé et accessible.
3. Recherche/filtres dans région fixe, modèles en overlay avec résultats défilants.
4. Compositeur vocal à droite, saisie/joindre/envoyer présents ; entrée globale
   crée un fil durable avant l’envoi, sans modifier le modèle du fil précédent.
5. Checks/build/tests, scénarios navigateur et captures 320/360/390/tablette/web,
   comparaison aux références, auto-revue, déploiement statique atomique.

## Réception
Aucun overflow horizontal, titre et outils restent visibles pendant scroll,
menu accessible sans perdre URL/brouillon, erreurs/succès dans overlay, avatar
nouveau partout. Quotas/contexte non communiqués non inventés. Les cadres
téléphone et les données d’exemple ne font pas partie de l’application.
Menu compact sans scroll si possible, scroll interne si faible hauteur.
Tester fil existant, renom, choix modèle isolé, prompts et recherche projet.
Aucune migration ou modification des données externes autorisée par ce lot.
