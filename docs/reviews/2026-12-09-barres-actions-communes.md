# Auto-revue — barres et actions communes

Périmètre : docs/specs/BARRES-FILTRES-ACTIONS-COMMUNES.md. Auto-revue du diff ;
aucune revue indépendante revendiquée.

- La hauteur des contrôles est définie dans le style desktop commun, y compris
  les boutons des selects. Les exceptions Skills/Agents redondantes sont retirées.
  Les selects natifs cachés restent hors règle ; leurs labels restent accessibles.
- `pageRefresh` ne contient que le rendu ; les handlers métier et leurs états
  disabled sont réutilisés. `frame` collecte explicitement les actions de page
  dans le slot de `appHeader`. Dialogs, explorateur et quotas restent contextuels.
- L’en-tête déclare cinq colonnes sur mobile, quatre en desktop avec Menu caché.
  Cela évite de reporter Menu à une deuxième ligne. Le sous-titre tronqué reste
  dans le DOM ; il n’augmente pas la hauteur lorsque la nouvelle action est présente.
- Le rafraîchissement MCP est hors de resultRows : la recherche locale ne peut
  pas réintroduire un doublon dans la liste. Le rafraîchissement générique MCP
  n’est utilisé qu’en absence du gestionnaire raccordé.
- Les filtres Conversations changent explicitement l’état existant. Corbeille
  garde son URL et ses lectures versionnées ; archives garde son réglage local.
  Aucune mutation n’est ajoutée pour filtrer.
- La lecture globale garde le curseur serveur `through`, ses contrôles de profil
  et son service. Bouton désactivé sans non-lues ou pendant chargement ; icône
  nommée sur téléphone, texte sur grand écran, dans la même barre que les filtres.
- Les attentes historiques du test Projets visant « compte MCP » sont corrigées
  vers le libellé déjà livré « compte Nora » ; aucun changement de connexion.
  Les fixtures du test de mise en page couvrent les nouvelles routes examinées.

Captures à relire et résultats : output/playwright/common-toolbar. Aucune donnée
utilisateur modifiée par les suites de qualification ; aucun modèle réel requis.

Réception finale : check, build, format:check et 128 tests passés (1 opt-in ignoré).
Suites des pages concernées passées, aucune erreur navigateur dans le parcours
commun final. Les fixtures ajoutées au test de mise en page évitent de compter
des réponses 404 de services non simulés comme des défauts produit. Le sous-titre
mobile est volontairement tronqué pour garder les actions sur une ligne.
Captures relues : Mémoire desktop remplie/vide, Projets à 320, Notifications à 320.
