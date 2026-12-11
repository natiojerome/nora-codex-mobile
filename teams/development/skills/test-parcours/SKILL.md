---
name: test-parcours
description: "Qualifier un parcours utilisateur complet, ses erreurs, sa géométrie et son accessibilité sur les formats concernés."
---

# Qualifier un parcours utilisateur

Lire critères et périmètre, puis identifier version/bundle figé, données et frontières simulées.

1. Préparer contenu rempli, nom long et état d’erreur pertinent. Vérifier le point d’entrée, l’action, le résultat visible et le retour, pas uniquement la présence d’un bouton.
2. Définir des assertions indépendantes de l’implémentation : objet réellement créé/lu, ID conservé, brouillon intact et absence de doublon.
3. Tester clavier/focus, fermeture d’overlay, navigation et réponse tardive selon le changement. Un navigateur sans stockage local vérifie que l’état est au serveur.
4. Contrôler les formats demandés : entêtes, commandes fixes, scroll, retours à la ligne et ratios. Relire les captures ; la largeur globale seule ne prouve pas qu’un élément n’est pas masqué.
5. Ne pas reconstruire le bundle pendant les essais. Nettoyer les fixtures et révoquer les sessions techniques ; ne pas utiliser une donnée réelle comme test d’écriture sans autorisation.

Retourner scénario, commandes, données/versions, résultats, captures et limites. Un échec de fixture se corrige explicitement ; il ne justifie pas d’assouplir les règles produit.
