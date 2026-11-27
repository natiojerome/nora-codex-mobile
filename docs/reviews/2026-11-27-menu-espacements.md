# Auto-revue — menu et espacements

Périmètre : docs/specs/MENU-ET-RYTHME-VISUEL.md. Revue effectuée par l’agent
implémenteur ; aucune revue indépendante revendiquée.

- Menu séparé du routeur et des formulaires : dialog natif dédié, aucune
  création de fil à l’ouverture, huit liens issus du manifeste existant.
  S006 reste compatible, normalisé vers le QG. Aucun accès serveur ajouté.
- Bandeau partagé par compte, onboarding fournisseur et écrans produit.
  Logo existant conservé, menu à droite, titre et actions sur une ligne distincte.
- Noms personnels échappés ; aucun secret ni identifiant technique ajouté au menu.
- Les tests de focus ont détecté une sortie transitoire vers le document au
  dernier Tab du dialog natif : bouclage explicite ajouté et vérifié.
- Les captures de Projets ont révélé un double espacement (gap de grille +
  marge des champs) : une seule source d’espacement ; recherche et filtre
  regroupés pour laisser le premier projet visible à 320×568.
- CSS de mise en page isolée dans layout.css ; anciennes règles du menu-page
  supprimées. Tokens des maquettes historiques conservés hors modification.
- Le déploiement exige la nouvelle feuille CSS et conserve la version précédente
  via son mécanisme atomique existant. Aucun changement DB/worker/permissions.
- Limite assumée : en paysage très court ou avec zoom, le centre du menu peut
  défiler ; fermeture et compte restent fixes. Ne jamais masquer les liens.

Preuves : tests/e2e/station.mjs (33 routes, cinq formats, conservation URL et
brouillon, nouvelle conversation explicite, focus, Échap et fond extérieur),
remote-data.mjs (première carte entière visible), six suites UI existantes.
Qualification déployée en lecture seule : tests/e2e/menu-live.mjs ; rapport
et captures dans qualification/ui/menu-layout.

Résultat final : contrôles de code, build, tests unitaires et six suites UI
réussis ; qualification sur le site déployé réussie sans mutation. Captures du
menu, des fournisseurs et d’un fil synthétique relues ; aucun défaut bloquant
identifié dans ce périmètre.
