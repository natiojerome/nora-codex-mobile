# Auto-revue : Wallets dans Nora — 9 décembre 2026

Cause du défaut : le lot précédent publiait le service Wallets et sa vue dans l'admin MCP, mais n'avait créé ni écran Onde ni liaison Wallets dans les services gérés du profil. La livraison corrige l'app elle-même.

Route /wallets dans le manifeste produit et le matcher Caddy ; entrée Ton espace commune aux deux menus. Page dédiée avec recherche, famille, Portefeuilles/Sauvegardes, filtre archives, pagination et actualiser au même emplacement que les autres pages. Adresses copiables, détail en dialog et erreur dans ce dialog. Aucun contrôle sans backend, solde inventé ou secret dans le navigateur.

Service optionnel du compte, séparé du coffre. Une nouvelle connexion peut être accordée pendant un login explicite au portail, avec reconnexion/déconnexion standard. Les clés orphelines sont réconciliées uniquement pour le libellé et l'installation concernés. Aucune sélection d'outil modèle nouvelle ; les quatre lectures applicatives passent par le gestionnaire commun et la clé du profil.

La passerelle expose uniquement quatre GET fermés et projette les champs publics avec un schéma borné, y compris les objets imbriqués. Un champ inconnu de récupération est retiré ; réponse incomplète du service = indisponibilité, pas catalogue vide. Aucune route recovery/signature/proxy générique. RLS et clés de compte restent au service MCP ; le front invalide les réponses après navigation, filtre ou compte changé.

Preuves avant publication : check/types et 753 frontières, format global et build de 41 routes ; 145 tests ordinaires (144 succès, 1 opt-in ignoré) ; 34 contrôles PostgreSQL/HTTP dans un conteneur temporaire supprimé. Nouveau test HTTP : cookie obligatoire, requêtes strictes, quatre projections publiques et refus des réponses mal formées ; test MCP SDK et liaison compte/déconnexion. Un ancien attendu de cinq services a été actualisé pour vérifier explicitement les six identifiants.

UI synthétique sur nora-dev : Wallets 320/390/768/1440, ouverture directe/rechargement, recherche/pagination, vue sauvegardes, détail404, copie, échappement, panne et réponse tardive après navigation ; aucune écriture/LLM, erreur JS ou débordement horizontal. Régressions MCP unifié et onglets Réglages passent. Captures et rapports sous output/playwright/wallets.

Auto-revue par l'agent auteur, pas de revue indépendante. Déploiement et lecture réelle du compte à vérifier après liaison opérateur ciblée. Les portefeuilles sont ceux des dernières sauvegardes vérifiées de chaque installation : pas de soldes RPC ni de création/renommage/signature distant. Le client natif reste responsable de ces opérations et de la restauration privée.
