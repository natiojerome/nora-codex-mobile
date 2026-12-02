
# Auto-revue — contrôles Onde intégrés

Relecture par l'auteur ; aucune revue indépendante n'est revendiquée.

## Contrats conservés

Les valeurs natives, noms de champs, FormData et événements change continuent
d'alimenter les contrôleurs existants. La sélection visuelle est un bouton puis
un dialog à radios ; le select porteur est masqué visuellement et retiré du
parcours accessible, sans supprimer son contrat de formulaire. Aucun ajout de
dépendance runtime, schéma de préférences, endpoint, migration ou appel LLM.

Le patch DOM prépare les mêmes wrappers dans ses fragments avant réconciliation.
Les autres rendus sont pris en charge par un observateur de mutations coalescé :
pas de rendu de page, de sauvegarde ou de requête dans cet observateur. Les
modifications ne sont écrites que si la valeur choisie diffère effectivement.

## Défauts corrigés pendant la qualification

- Les nouveaux boutons de choix rendaient ambigus des sélecteurs de soumission.
  La commande et les tests ciblent désormais explicitement le bouton primary.
- Escape dans une recherche native commençait par vider le champ. La sheet
  intercepte Escape pour fermer immédiatement et rendre le focus au déclencheur.
- Une sheet ne doit pas survivre à la fermeture de son dialog métier. L'observateur
  contrôle aussi open, disabled, hidden et les changements d'options ; le choix
  revérifie profil, route, contrôle connecté et empreinte des options avant effet.
- Le catalogue conserve ses contrôles fixes, remet le scroll à zéro lors d'un
  filtrage et protège les réponses tardives par compte, route, fenêtre et génération.
  Le cache est indexé par compte et fournisseur.
- Le pied de liste partagé ciblait seulement les contrôleurs conversation et
  onboarding. Il utilise aussi l’action propre au catalogue spécialiste ; le
  passage de60 à120 est testé sans enregistrer de réglage agent.
- La recherche de projets ne vide plus le projet confirmé. Ses anciens résultats
  sont retirés pendant une nouvelle recherche ; Retour conserve le choix. Les
  lectures tardives sont ignorées après départ, fermeture ou autre recherche.
- Le bandeau distingue contexte utilisé et quota restant. Un reset futur affiche
  aussi le jour ; les fenêtres proviennent des durées réellement communiquées.
  Les limites du profil conservent leurs validations et réconciliation existantes.

## Limites de cette tranche

Les captures sont des navigateurs automatisés avec données synthétiques, distinctes
d'une validation humaine sur téléphone. Le contrôle HTTPS final est en lecture
seule ; il ne valide pas une nouvelle génération modèle, la qualité de transcription
ou un nouveau protocole MCP. Le moteur, les permissions et la file sont inchangés.

Le composant couvre les choix simples actuellement utilisés. Les futurs selects
multiple ne sont pas transformés. Les projets sont recherchés/paginés par le MCP,
sans liste globale téléchargée ni favoris ajoutés aux préférences.


## Résultats finaux

Contrôles de base complets passés,96 backend et1 opt-in ignoré.27 suites navigateur
passées, puis controls-integration et dev-team repassées après les derniers
ajustements du libellé accessible et de la pagination par contrôleur. Vérification
HTTPS quatre formats :68 assets conformes au build,0 écriture métier,0 appel
modèle,0 erreur JS, QA révoquée. Rapports dans qualification/ui/controls-integration.
Le déploiement est statique/atomique, avec release précédente conservée ; les
services natifs et les données de l'utilisateur ne sont pas remplacés.
