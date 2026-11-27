# Auto-revue — FAB, formes et renommage

Agent implémenteur, aucune revue indépendante revendiquée.

- Renommage serveur existant, accès enfoui : bouton stylo visible dans le titre.
  Overlay spécifique protégé contre le rendu des réglages. Identifiant du fil
  capturé dans le formulaire ; sauvegarde retardée ne vise pas le fil courant
  par accident. Bouton désactivé pendant requête, retour et erreur visibles.
- Tests : erreur réseau puis reprise, titre conservé après reload et second
  navigateur, renommage depuis les réglages malgré un refresh, brouillon conservé.
- Créations sorties du menu : FAB contextuels réutilisent les mêmes routes et
  idempotences existantes. Formulaires en overlay. Aucun FAB devant le composeur.
- Menu sans cartes, colonnes de même hauteur de ligne ; test géométrique ajouté.
  Barre basse sans Activité. Journal toujours accessible en navigation secondaire.
- Trois rayons explicites au lieu des formes disparates ; switches/indicateurs
  gardent leurs formes fonctionnelles. Gouttières et logo alignés.
- Réserve de 88 px en fin de liste pour atteindre les derniers éléments sous
  le FAB. Le menu reste fermé sans changer URL, brouillon ou position de lecture.
- Aucune modification de schéma, d’authentification ni de permissions moteur.
  Déploiement statique atomique conservant la version précédente.

Contrôles : TypeScript/frontières, formatage, build, unitaires et six suites UI.
Preuves visuelles et qualification déployée : qualification/ui/fab-navigation.

Bilan déployé : renommage réel vérifié sur la conversation synthétique existante,
titre restauré ensuite ; aucune conversation utilisateur modifiée, aucun appel
LLM. Captures du menu sans tuiles, du titre modifiable et des FAB relues sur
320 px. Aucun défaut bloquant identifié dans le périmètre de ce lot.
