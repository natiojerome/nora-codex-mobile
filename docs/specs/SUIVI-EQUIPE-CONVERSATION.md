# Suivi du travail délégué dans la conversation

État : la délégation durable et sa réconciliation existent. La fenêtre Travail de l'équipe ne lit les états qu'à l'ouverture ou sur Actualiser, tandis que le polling général ne la rafraîchit pas. Le parent délégué affiche encore un statut de file générique ; le modèle effectif de chaque spécialiste, présent au contrat, n'est pas affiché.

Lot : uniquement frontend. Nora reste l'interlocutrice ; aucune nouvelle délégation ni génération réelle pour tester. Aucun changement de file, permissions, modèles ou réconciliation serveur.

Contrats : lecture automatique au plus une fois toutes les cinq secondes dans la fenêtre de suivi visible, une lecture automatique en vol au maximum. Pause fenêtre fermée, page masquée, autre compte/route, vérification humaine ouverte, action manuelle en cours et phase finale sans enfant actif. Les anciennes réponses ne remplacent pas une lecture manuelle plus récente et ne rouvrent jamais une fenêtre. Erreur réseau : conserver les derniers rapports et afficher un état indisponible distinct d'un résultat vide.

Présentation : phase de coordination et comptes de statuts réellement lus, modèle effectif du spécialiste si communiqué, rapports ouverts et position de lecture conservés pendant les actualisations. Le parent distingue attente de l'équipe, synthèse en attente et synthèse en cours sans présenter une erreur d'enfant comme un succès. Le composeur, le brouillon et le modèle du fil ne sont pas modifiés par ces lectures. La vérification/clôture reste une action humaine versionnée ; aucune écriture automatique.

Réception : navigateur avec transitions de spécialistes, pause/reprise de visibilité, requête retenue, fermeture/navigation avant réponse, erreur/reprise, lecture manuelle concurrente et vérification humaine. Vérifier petits écrans et desktop ; suites produit et auto-revue, déploiement statique atomique et contrôle HTTPS sans mutation des données réelles.
