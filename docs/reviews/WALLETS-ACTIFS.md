# Auto-revue : Wallets compacts et actifs

Liste principale : noms, adresses regroupées et réseaux du snapshot nommés. Une adresse commune à plusieurs réseaux n'apparaît qu'une fois ; ni famille technique, capacités de signature, dates de sauvegarde ou contrôles de restauration sur ces lignes. Recherche et sauvegardes secondaires conservées.

Voir détails est un véritable lien /wallets/:wallet vers une page produit séparée. URL stable, entrée à froid et reload, retour aux wallets et menu actif. Recherche d'actif, réseau nommé et soldes nuls, tableau Actif/Réseau/Montant et actualisation explicite. Les montants restent des chaînes exactes, seule la virgule d'affichage change ; aucune conversion Number ou valorisation inventée.

Lecture publique wallets_assets via la connexion du compte ; paramètres fermés et schéma de projection, champs privés retirés y compris dans les actifs. RLS et contrôle du wallet précèdent toute RPC côté MCP. Le navigateur ne voit aucune URL RPC, credential ou clé wallet. Panne/réseau indisponible distinct du vrai zéro et résultat antérieur signalé. Couverture non universelle expliquée avec des mots courants.

Contrôles avant publication : check/types753frontières, format, build42routes,145 tests (144 succès+1opt-in ignoré) et34 PostgreSQL temporaires supprimés. Tests HTTP étendus aux actifs et réponses mal formées ; UI sur320/390/768/1440 : adresse groupée/noms réseau, montant >2^53 intact, filtre réseau/solde nul, lien/cold reload du détail et sauvegardes. Lectures réelles du MCP sur Base :3actifs, montants en chaînes ; cinq tests RPC (précision, panne, chainId, coalescence/cache, autre compte sans RPC et concurrence8 maximale) et suite RLS A/B du service passent. Aucun modèle réel ou transaction.

Revue effectuée par l'auteur, sans revue indépendante revendiquée. Publication de l'app et contrôle HTTPS réels à compléter ; les soldes sont demandés aux réseaux et les API externes peuvent être indisponibles ou indexer partiellement des jetons. Pas de prix fiat ni de nouveau droit de signature.
