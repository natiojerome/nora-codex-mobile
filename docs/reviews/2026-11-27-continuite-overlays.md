# Auto-revue — continuité des fils et overlays

Revue de l’agent d’implémentation, sans revue indépendante. Spécification : CONTINUITE-ET-OVERLAYS.md.

Causes confirmées : le CTA mobile du QG visait la création ; les fils vides étaient des UUID en sessionStorage ; les retours de sous-écrans ne portaient pas systématiquement l’identifiant du fil. Le précédent test vérifiait les bulles et API, sans couvrir le parcours complet depuis le QG et le rechargement d’un fil vide.

Corrections : ressource Session durable avant le message, création PUT idempotente, métadonnées titre/modèle persistées et héritées atomiquement lors d’une mission. Migration additive avec reprise des anciens titres et sélections. URLs canoniques et contexte conservé dans les liens. Aucun échec d’historique présenté comme un nouveau fil. L’éditeur de modèle utilise les métadonnées serveur en priorité ; une sélection locale périmée ne remplace plus un choix effectué ailleurs.

Dialog commun avec contenu défilant et validation fixe. Création/édition de projet, éléments, autorisation historique, Prompts et réglages de conversation passent par ce composant. Les formulaires fermés sont retirés du DOM. Les erreurs et confirmations restent visibles dans le dialog. Un test de coupure a détecté la récupération cachée derrière l’overlay : elle est maintenant affichée à l’intérieur et mène à l’élément récupéré, sans nouvelle création.

L’écran fournisseur ne rejoue plus l’onboarding pour une installation configurée. Il distingue les connexions et le défaut des nouveaux fils. Le sélecteur est compact, avec fournisseur unique, recherche, filtres dépliables et validation directe selon la portée. Les connexions s’ouvrent dans un overlay et n’affectent pas le défaut par elles-mêmes.

Validation : tests backend, PostgreSQL isolé (incluant fil vide, idempotence, reprise de titre et modèle après reconstruction du service, deux messages dans le même fil), parcours navigateur continuité et second navigateur sans cache, scopes modèle/défaut distincts, validation visible sur 320×568. Les tests de fumée attendent désormais la route effective : attendre seulement une app déjà visible masquait les transitions. Qualification native après déploiement consignée dans qualification/ui/continuity/live.json.

Limites conservées : Prompts/archives restent propres à l’appareil, projets pas encore liés aux workspaces, voix continue et MCP arbitraires hors de ce lot. L’onboarding initial reste un parcours dédié ; les éditions d’une installation déjà configurée utilisent les overlays.

## Anciens fils
Le contrôle de l’état réel a trouvé trois checkpoints sans profil de permissions. Leurs messages étaient visibles mais leur prochain tour restait refusé par l’adaptateur. Correction : nouveau thread natif avec permissions actuelles vérifiées et restauration bornée des échanges terminés de la base Nora. L’identifiant de conversation reste identique, aucune ancienne commande ou ancienne permission n’est reprise. Un indicateur persistant garde la restauration en attente jusqu’au démarrage confirmé du tour. Les profils nommés divergents restent refusés. Tests d’interruption avant l’accusé de réception et de reprise inclus.
