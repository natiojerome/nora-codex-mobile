# Suites utiles de la revue technique

Périmètre autorisé : qualification MCP manquante, reprise des éditions Vault et
maintenance ciblée du serveur de tests. Pas de découpage frontend, factorisation
des adaptateurs, benchmark spéculatif ni modification de design.

Une édition peut porter un UUID `operationId`, identique pour la même tentative et
son rejeu. Il sert de version chiffrée stable avant le commit SQL. Après commit,
le même identifiant et contenu rendent la version déjà obtenue sans nouvelle révision.
Une autre valeur ou métadonnée, un identifiant réutilisé pour une autre version,
un autre compte ou une version ancienne après une édition suivante sont refusés.
L’UI privée transmet cet UUID, conservé dans le formulaire tant que la tentative
reste ouverte ; aucune valeur n’est persistée dans le stockage navigateur.
Les anciens clients sans UUID restent compatibles, sans garantie de rejeu étendue.
Annuler/recharger le formulaire crée une nouvelle tentative : pas de reprise
universelle des anciennes écritures abandonnées ni de nettoyage implicite du coffre.

Réception : interruption SQL injectée après écriture OpenBao réelle, rejeu avant
et après commit sans duplication, conflits et accès croisés ; tests privés app et
protocoles HTTP/MCP. Suites serveur Memory/Projects/Conversations sur conteneurs
PostgreSQL dédiés ; sauvegarde/restauration comprises. Aucun fournisseur réel payé,
mail ou transaction émis. Nettoyage des seules ressources possédées par les tests.

Disque : supprimer uniquement les caches APT régénérables identifiés. Conserver
observations, archives, volumes et données des autres projets. Documenter l’espace
restant et ne pas déclarer la saturation durablement résolue sur une petite marge.
