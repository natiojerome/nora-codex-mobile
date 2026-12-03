
# Auto-revue — défilement des selects (3 décembre 2026)

Revue par l'auteur du correctif, pas une revue indépendante.

## Cause et correction

La reproduction CLI utilise le composant publié et80 choix synthétiques, sans
authentification ni écriture métier. Après molette, le fieldset reste à scrollTop0 :
le dialog mesure628px utiles pour5444px de contenu, et son overflow hidden coupe
la liste. Le fieldset est dimensionné à484px mais son contenu déborde à5300px.
L'application du scroll au fieldset flex ne donnait donc pas un viewport utilisable.

Une div flex à min-height0 reçoit maintenant overflow:auto ; le fieldset sémantique
et ses radios restent à l'intérieur, en hauteur naturelle. La même sonde donne
scrollTop700, viewport484px/contenu5300px et dialog628px sans débordement.
L'en-tête et la recherche restent hors du viewport. Aucune valeur métier,
requête, pagination ou dépendance supplémentaire n'est introduite.

Le clic sur une radio déjà cochée ne déclenchait pas change et ne fermait pas la
sheet. Le clic natif de radio et le change clavier utilisent désormais la même
validation. La source est libérée avant le change natif éventuel ; un choix effectif
émet un seul change métier, un choix identique n'en émet aucun. Focus rendu au
bouton, parent et brouillon conservés. Les contrôles de profil/route/empreinte des
options/disabled et fermeture du parent restent appliqués.

## Audit des listes

Tous les selects simples utilisent ce composant commun. Les listes des modèles
et le choix de projets ont déjà des viewports div ; leurs fieldsets ne portent pas
le défilement. Les scénarios existants vérifient leurs contrôleurs et leur reprise.
La régression ajoutée teste réellement les gestes, au lieu de seulement filtrer
jusqu'à une option ou de laisser Playwright la faire défiler automatiquement.

Listes80 choix et7 choix, groupes/indisponibilité, recherche/aucun résultat,
option hors premier écran, molette jusqu'au bas, PageDown et gestes tactiles
CDP après retour au haut. Vérification du scrollTop, dernière option entièrement
visible avant clic, en-tête/recherche immobiles et parent non déplacé. Même choix
sans événement supplémentaire, choix différent avec un seul événement, FormData,
focus et brouillon. Formats320×568,390×700,768×900,1440×900 et320×400.

La qualification est Chromium automatisé avec gestes tactiles simulés ; elle ne
prétend pas remplacer un essai sur appareil physique ou sur WebKit. Pas de test
SQL requis pour ce correctif frontend. Les preuves sont dans
output/playwright/select-scroll et la spec dans docs/specs/SELECTS-DEFILEMENT.md.


## Résultats

Types/558 frontières, format, build,96 backend et27 suites UI passés (1 test opt-in
ignoré). HTTPS sur320/390/768/1440 :68 assets identiques au build et sélection de
la dernière option d'une liste synthétique80 choix après molette jusqu'au bas.
Aucun appel LLM, aucune écriture métier ni erreur JS ; QA révoquée. La release
statique précédente est conservée et les services natifs ne sont pas redémarrés.
