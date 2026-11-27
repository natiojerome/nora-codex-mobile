# Plan d’action — rendre Nora utilisable avant toute nouvelle fonction

Base : 9f60949. Ordre imposé : audit → specs → implémentation → tests → revue → déploiement.

1. **Audit et cadrage.** Lire les routes, rendus, actions et preuves visuelles.
   Identifier ce qui possède réellement une API ou un effet local. Écrire la
   spécification UI-OPERATIONNELLE et consigner les défauts avant modification.
2. **Routes et navigation.** Remplacer le catalogue des 128 maquettes par un
   manifeste produit ; retirer le rendu de secours en maquette et les entrées
   mortes. Garder les sources de design en dehors des fichiers servis.
3. **Composeur et écrans.** Retirer micro/photo, notifications non livrées,
   métriques absentes et faux contexte de projet ; conserver les parcours réels.
   Corriger les titres et les doublons de navigation.
4. **Visuels.** Vérifier les ressources chargées et les noms d’icônes ; corriger
   les conflits de mise en page mesurés, sans redessiner le produit.
5. **Qualification.** Tester l’ensemble du parcours conservé, les liens retirés,
   textes longs, affichage mobile, erreurs et sécurité. Adapter les tests qui
   considéraient à tort qu’afficher une maquette suffisait à valider une fonction.
6. **Revue.** Relire le diff après les tests : routes/actions, rendu, état,
   authentification, régressions et portée. Documenter les constats et corriger
   les défauts bloquants avant publication.
7. **Livraison.** Mettre à jour docs et captures, pousser les commits, déployer
   la passerelle uniquement si nécessaire et les fichiers web, vérifier HTTPS
   et CI. Ne pas redémarrer API/worker ni changer de fournisseur pour ce lot.

Aucun ajout métier en parallèle. La suite du plan de développement reprend
après cette remise en état, selon des specs propres à chaque tranche.

État : étapes1–6 réalisées. Publication statique et contrôle HTTPS réussis ;
preuves dans qualification/ui/station. Revue documentée avec 11 constats corrigés.
La CI rejoue désormais aussi les quatre suites navigateur.
