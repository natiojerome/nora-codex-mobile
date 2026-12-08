# Auto-revue — navigation, en-têtes desktop et prompts

## Périmètre relu
Contrat : docs/specs/NAVIGATION-ENTETES-PROMPTS.md. Diff relu : insertion Fichiers
au sein du groupe primaire des deux rendus ; CSS de compactage limité à 1100 px
et plus ; suppression du fond/overlay imposé aux routes prompts ; formulaires
et aperçu réellement rendus dans la page. Les autres dialogs restent raccordés.

## Constats et corrections
- Les sélecteurs ID des catalogues gagnaient sur la première règle flex générique :
  sélecteurs explicités et capture desktop revue après correction.
- Fichiers conservait une typographie de bouton différente des liens voisins :
  styles ciblés harmonisés dans les menus, sans modifier l’en-tête mobile.
- Fermer un dialog depuis une page prompts ne quitte plus arbitrairement la page.
- Retour de l’éditeur vers la bibliothèque ; retour bibliothèque vers son origine
  ou la conversation/accueil en accès direct. Anciennes URLs et contexte conservés.
- Relecture supplémentaire : les liens de création et modification transmettent
  explicitement le contexte URL de la bibliothèque, y compris sans stockage local
  ou avec un autre fil en mémoire. Test dédié en navigateur vierge ajouté.
- Les erreurs de sauvegarde sont aussi annoncées dans le formulaire ; saisies et
  protection par révision conservées lors d’un conflit.
- Tests historiques mis à jour pour exiger des pages dans le contenu et l’absence
  d’overlay ; aucune assertion retirée sur conservation du fil/brouillon.

## Preuves
output/playwright/navigation-layout-prompts contient mesures avant/après, captures
et rapports. Les en-têtes mobiles des cinq pages contrôlées sont géométriquement
identiques à 320/390/768 px. Recherche et filtres restent utilisables. Contrôles
1100/1280/1440/1920 px, champs et boutons contenus dans leur barre. Captures relues
avec contenu de test, petite largeur et noms de conversation longs.

Suites desktop-routing, Onde, continuité, isolation des profils, identité/portée des prompts actifs et contrôles
intégrés réussies. Isolation : navigateur vierge, comptes simultanés, double envoi,
réponse perdue et conflit conservant le brouillon. Types/647 frontières, format,
build, 122 tests backend réussis/une suite PostgreSQL optionnelle ignorée,
quatre gardes produit. Aucun changement backend/API/stockage ni appel modèle.

Auto-revue uniquement ; aucune revue indépendante revendiquée. Les tests UI
utilisent des services simulés et les assets compilés. Publication et contrôles
des assets réellement servis consignés séparément après déploiement.

## Publication vérifiée
Déploiement web atomique uniquement. Les contrôles desktop-routing passent aussi
avec NORA_UI_ORIGIN=https://dev.natio.re : assets réels, API interceptées par les
fixtures, aucun appel modèle ou effet métier réel. Hashes main/pages/prompts/
components/actions/navigation/desktop/primary-agent et deux CSS égaux au build.
Les 75 modules initiaux n’annoncent aucune source map. Les cinq services restent
actifs. Rapports : output/playwright/navigation-layout-prompts-live.
