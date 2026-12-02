# Navigation fiable — correctif du 2 décembre 2026

État observé : Tâches appelle `/ui/sessions?limit=100`, refusé par le schéma strict de la passerelle (400). Le parcours asynchrone de navigation ne contrôle pas sa génération après plusieurs attentes, notamment la recherche du dernier fil et l'ouverture du formulaire de création.

Périmètre : préserver la dernière destination choisie, les retours navigateur et les liens de conversations. Aucune modification du stockage, des permissions ou des appels LLM.

Contrats : les choix de conversations utilisent le contrat existant `/ui/sessions` et sa pagination, sans paramètre non pris en charge. Chaque navigation possède une génération et un compte d'origine. Une navigation dépassée ne peut ni rediriger, ni ouvrir un formulaire, ni changer le fil actif, ni afficher une erreur obsolète. Les modules de données conservent leur rendu partagé, qui relit toujours la route courante ; revenir sur une page pendant son chargement ne doit pas laisser son indicateur bloqué.

Erreurs : une requête échouée sur la page courante conserve un message utile ; une erreur de chargement d'une page quittée est ignorée. La disparition d'un fil ne crée pas implicitement un nouveau fil.

Réception : tests navigateur avec réponses bloquées puis libérées après changement de page, sur mobile et desktop ; navigation par menu, retour arrière, tâches et règles sans erreur 400 ; aucune écriture métier ou consommation de modèle lors des qualifications live. Auto-revue du diff et contrôles du dépôt avant déploiement statique atomique.
