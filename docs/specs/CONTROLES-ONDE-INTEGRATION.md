# Intégration des contrôles Onde validés — 2 décembre 2026

Référence : design/explorations/onde-controls, retour favorable puis « Oui lets go ». Conserver l'identité, les tailles lisibles et les contrôleurs métier. Aucun exemple du prototype dans le produit.

## Périmètre et contrats

1. Bandeau fixe dans la conversation : contexte utilisé, quota restant et reset réellement communiqués. Détails lisibles en sheet ; limites de fonctionnement dans un second niveau explicite, sans confondre réglages et télémétrie. Durées dynamiques (une semaine seulement reste une semaine), inconnus indiqués, aucun plafond monétaire supposé. Ne jamais montrer les quotas du fournisseur précédent après changement de modèle.
2. Focus ardoise et fond clair, sans contour vert. Indication clavier visible. textarea, champs et boutons cohérents, y compris les dialogues.
3. Composant partagé de choix simple : bouton visible, sheet dialog/radios, recherche pour liste longue, valeur sélectionnée/disabled/groupes conservés, clavier, Escape et restitution du focus. Le select original reste porteur de la valeur FormData et des événements existants, sans second contrôle accessible. Aucun changement de valeur lors d'une simple ouverture/annulation. Fermer sans appliquer si profil/route/contrôle/options d'origine changent. Les dialogues métier restent ouverts derrière la sheet et leurs brouillons sont conservés.
4. Catalogue modèles : pied de liste séparé avec nombre effectivement affiché et bouton neutre pour le prochain lot jusqu'à60. Recherche/filtres/fournisseur fixes, sélection du fil distincte du défaut. Pagination existante, aucun délai simulé et aucune requête modèle supplémentaire. Une réponse de catalogue ancienne ne remplace jamais une autre fenêtre ou un autre compte.
5. Création : écran compact avec espace personnel par défaut ou projet du contexte. Projet facultatif avant premier message et association ultérieure conservée. Un choix explicite ouvre une recherche MCP paginée, quelques résultats initiaux, compte affiché sans total inventé. Pas d'ajout de récents/favoris dans les préférences strictes. Sélection conservée lors d'une recherche puis Retour. Une erreur de projet ne crée pas implicitement dans l'espace personnel. Aucun fil créé avant confirmation ; aucun message envoyé automatiquement.

## Architecture et erreurs

Adapter les rendus et modules web uniquement. Le composant de choix ne modifie ni schéma d'API ni propriétés des modèles. Les mêmes valeurs internes et événements change continuent d'alimenter les contrôleurs existants. Préparer les contrôles avant le patch DOM pour préserver l'identité des nœuds, puis observer les rendus directs sans boucle de mutation. Budget de lectures du catalogue inchangé ; recherche projets débouncée et réponses protégées par profil/route/génération.

Quotas indisponibles distincts de zéro ; erreurs de lecture sans écriture implicite. Erreurs de confirmation conservées dans le dialog. Les versions/CAS/reçus et les protections du compte restent applicables.

## Réception

Tests navigateur dédiés : sheet imbriquée/clavier/recherche/disabled/annulation/FormData, navigation et réponse tardive, quota hebdomadaire seul et fournisseur indisponible, pagination60→120 avec filtres, grand catalogue projets et recherche hors première page, défaut personnel/contextuel/annulation/association et pertes réseau. Rejouer les suites existantes, géométrie320/390/768/1440, petits écrans et textes longs. Types/frontières/format/build/backend, auto-revue et corrections. Déploiement statique atomique avec retour possible puis HTTPS en lecture seule ou données interceptées, sans génération LLM ni mutation des données réelles.
