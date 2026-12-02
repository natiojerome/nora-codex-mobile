# Auto-revue — navigation fiable, 2 décembre 2026

Revue effectuée par l'agent auteur ; ce document ne constitue pas une revue indépendante.

## Constats et corrections

- Reproduit en HTTPS : `/ui/sessions?limit=100` renvoie 400 INVALID. Le schéma strict de la passerelle accepte `after`, `projectId`, `trash`, pas `limit`. Les écrans Tâches et Règles utilisent désormais `/ui/sessions`, sans élargir les permissions de la passerelle.
- Reproduit avant correction dans un navigateur : bloquer la lecture des services lors de l'ouverture de Nouvelle conversation, naviguer vers Projets, puis libérer la réponse ouvre à tort le formulaire de création au-dessus de Projets. Le contrôle unique de génération ne couvrait pas le retour du parcours imbriqué.
- Les continuations de navigation vérifient désormais génération et compte après les attentes et avant effets de bord. Le résultat d'un ancien parcours ne sélectionne plus un fil, n'ouvre plus une création et ne publie plus d'erreur tardive. Les callbacks des caches partagés restent raccordés au rendu de la route courante : les couper laisserait un chargement bloqué après un aller-retour sur une page déjà en cours de chargement.
- Le cas de conversation sans identifiant vérifie aussi la génération après la recherche du dernier fil. Un test dédié bloque puis libère cette liste après navigation vers Projets.
- Le point d'entrée historique `tests/e2e/navigation.mjs` est conservé. La nouvelle suite `navigation-races.mjs` rejoint le lanceur UI standard.

## Limites de portée

Aucun stockage, schéma SQL, permission, réglage modèle ni service natif modifié. Les requêtes déjà parties ne sont pas interrompues : leur continuation de navigation est ignorée. La pagination du choix de conversations conserve le contrat déjà exposé ; ce correctif n'ajoute pas une recherche de tous les fils. Les tests de course utilisent des données synthétiques et des réponses bloquées volontairement ; les vérifications HTTPS complémentaires restent en lecture seule et sans LLM.

## Validation

Voir `qualification/ui/navigation/report.json` pour les huit contrôles mobile/desktop et `docs/QUALIFICATION.md` pour le bilan de livraison.
