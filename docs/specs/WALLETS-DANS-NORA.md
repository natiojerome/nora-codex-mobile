# Wallets dans l’app Nora — 9 décembre 2026

Constat : le MCP /wallets et l’admin sont déployés mais aucune route ou liaison Wallets n’existe dans Onde. Le catalogue réel contient 13 wallets. La correction doit les afficher dans l’app sans déléguer l’écran au portail.

Route /wallets, manifeste produit et entrée Ton espace communs mobile/desktop. Deux filtres Portefeuilles/Sauvegardes, recherche nom/adresse et famille, filtre archives, pagination et actualiser au même emplacement que les autres pages. Adresses copiables, détail en dialog, état vérifié/reçu et origine de sauvegarde. Aucun solde fictif, clé, signature ou action de restauration privée dans le navigateur.

MCP géré Wallets propre au compte, séparé du coffre. Le navigateur appelle quatre lectures fermées de la passerelle ; aucune URL ni méthode MCP libre. Projection validée des seuls champs publics. Même isolation de profil, révocation, suspension et sélection d’outils que les autres connexions. Les lectures applicatives n’accordent aucun nouvel outil au modèle.

Service optionnel autorisé pendant le login explicite au portail, reconnexion/déconnexion possibles dans MCP. Pour le compte actif qui demande cette correction, liaison opérateur uniquement après comparaison du propriétaire de la clé avec le profil ; autres accès/profils préservés et copie privée de retour arrière. Clé Wallets ordinaire, jamais la clé native de récupération.

Erreurs : absence de liaison/clé révoquée/suspension visibles avec lien MCP ; indisponibilité ne devient pas catalogue vide ; réponse mal formée refusée, détail404 signalé dans le dialog. Réponses tardives ignorées après navigation, filtre ou compte changé ; données précédentes effacées avant le rendu du nouveau compte.

Plan : ajouter contrat/connexion et routes fermées ; page/navigation ; tests backend, PostgreSQL temporaire et UI 320/390/768/1440 ; auto-revue et contrôles ; sauvegarder, lier le seul compte actif vérifié, déployer et constater 13 wallets en HTTPS. Aucun appel LLM ni transaction.
