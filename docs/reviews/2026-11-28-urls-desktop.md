# Auto-revue — URLs et desktop Onde

## Changements

- URLs publiques dans route-paths.ts, décodage et History API dans router.ts.
  Les codes internes du catalogue ne sont plus des URLs ; anciens favoris gardés.
- main.ts normalise les anciens liens avec replaceState et conserve session, projet,
  prompt et run. Le garde-fou d’envoi global compare toute l’adresse, pas seulement son hash.
- Navigation interne interceptée uniquement sur les routes connues du même domaine,
  en respectant téléchargements, cibles, touches modificatrices et actions existantes.
- Les liens d’accès privés restent dans le fragment puis sont retirés avant échange.
- Validation des segments UUID et rejet des séparateurs encodés et encodages malformés.
- Navigation desktop et contexte extraits dans desktop.ts ; desktop.css isolé du mobile.
  Récents, moteur et état proviennent de données réellement chargées, aucune activité inventée.
- Grille projets à deux/trois colonnes, lecteur et composeur bornés, défilement central
  séparé des commandes. Menu overlay conservé sur téléphone et tablette.
- Template Caddy : fallback HTML sur les seules routes produit. API, assets et labs exclus.
  Mise à jour du site courant avec sauvegarde, validation puis reload, aucun autre service touché.

## Vérification

Tests dédiés desktop-routing : 34 associations de routes, chemins malformés, quatre
largeurs desktop (1100/1280/1440/1920), liens directs et rechargement, anciens favoris,
retour/avance sans nouveau document, identité/draft/overlays, absence de création de fil.
Régressions conversations, projets/MCP, compte et fournisseurs ; six formats Onde conservés.
Contrôle HTTPS complémentaire : chemins lisibles, ressources réellement servies, desktop,
404 pour un asset absent et pour un chemin hors produit, aucune mutation ou génération LLM.
Captures et rapports : qualification/ui/desktop-routing et qualification/ui/onde-product.

Auto-revue, sans revue indépendante ni essai physique sur appareil.
