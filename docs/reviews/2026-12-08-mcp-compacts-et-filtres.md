# MCP compacts et filtres — auto-revue

Référence : docs/specs/MCP-COMPACTS-ET-FILTRES.md. Revue personnelle du diff après
les contrôles ; aucune revue indépendante revendiquée.

- Les trois segments reprennent le composant Outils/Skills et exposent leur état
  via aria-pressed. La recherche combine nom/adresse et type, sans appel externe.
- Seul le résultat est remplacé pendant la frappe : focus et saisie restent en
  place. Rafraîchir conserve les filtres ; le reset du compte les réinitialise.
- Une seule liste, sans titres/descriptions de groupes ; les détails restent dans
  le dialog. Les noms reviennent à la ligne, le statut reste textuel, les icônes
  décoratives sont masquées aux lecteurs d’écran. Le bouton de carte a un nom
  accessible explicite et un focus clavier visible.
- Connexion, suspension, sélection d’outils et renouvellement gardent leurs ports
  et contrôles. Aucun droit ajouté, aucune mutation ajoutée aux filtres.
- Types/format/build et116tests backend réussis,1opt-in ignoré ; quatre suites UI
  réussies. Les attentes textuelles/structurelles ont été alignées sur les cartes.
- Captures relues en320px (liste remplie et nom long), géométrie contrôlée sur
  quatre formats ; gestion au clavier et régression de conversation testées.
- Seul le frontend statique est publié ; rollback par release précédente. Smoke
  live séparé, sans écriture métier ou LLM, avec révocation de la session QA.

Aucun défaut bloquant trouvé dans ce périmètre. Les constats de l’audit précédent
restent distincts et ne sont pas déclarés résolus par cette évolution visuelle.
