# Sélection groupée MCP — auto-revue

Revue personnelle du diff après qualification, pas de revue indépendante.
Contrat : docs/specs/MCP-SELECTION-GROUPEE.md.

- Les boutons type=button ne soumettent pas le formulaire. Ils agissent sur les
  descripteurs du brouillon ; version, digest et contrôles de sauvegarde existants
  restent conservés. Aucun outil appelé lors de la sélection.
- Sans filtre : tout le catalogue découvert, pas seulement la page de60cases.
  Avec filtre : tous les résultats ; choix hors filtre préservés. Les libellés
  rendent ce périmètre explicite. Catalogue partiel toujours signalé séparément.
- Compteur/cases/actions synchronisés ; changements individuels conservent leur
  focus. Actions occupées, vides ou sans effet désactivées. Petit écran : les deux
  commandes peuvent revenir sur deux lignes sans déborder.
- Tests : types/format/build,116backend réussis et1opt-in ignoré, deux suites MCP.
  Enregistrement groupé3outils et effacement, relecture, choix individuels,
  annulation, sélection123en brouillon, filtres et pages non affichées vérifiés.
- Le plafond existant32reste applicable. Ce lot ne promet pas d’autoriser123outils.
  La sélection groupée ne contourne ni ce plafond ni le mode d’exécution du fil.
- Captures de dialogs remplis vérifiées, notamment commandes visibles en320px.
  Smoke live en brouillon seulement, sans sauvegarde des accès du propriétaire ;
  inventaire avant/après identique et session QA révoquée.

Aucun défaut bloquant trouvé dans ce périmètre. Aucun installateur, contrat API,
stockage ou worker modifié ; publication frontend statique réversible.
