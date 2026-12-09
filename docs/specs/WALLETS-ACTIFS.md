# Wallets : liste compacte et actifs

Nom, adresse regroupée et réseaux lisibles, sans famille cryptographique, capacités ni états de sauvegarde sur la liste principale. Voir détails est un véritable lien /wallets/:wallet vers une page rechargeable avec actifs, montants exacts et filtre réseau. Une adresse commune à plusieurs réseaux n'est pas répétée. Les sauvegardes restent accessibles en second plan.

Lecture wallets_assets via MCP du compte, aucune URL ni signature exposée. Catalogue enrichi avec les réseaux publics du snapshot retenu. Soldes demandés aux réseaux côté MCP, endpoints privés configurés par opérateur, contrôle de propriété avant RPC. Cache et limites réseau, pas de données fictives. Montants décimaux conservés comme chaînes (pas de conversion Number). Réseaux indisponibles distincts des soldes nuls, couverture partielle annoncée en français ; pas de valorisation fiat.

Page détail : recherche d'actif, réseau nommé, masquer/afficher soldes nuls et actualisation. États chargement/erreur/partiel/historique, liens retour/cold open/reload, réponses tardives ignorées après navigation/compte. Formats mobile/desktop et données longues vérifiés avant publication, test HTTP projection sans secret, montants >2^53 et panne. Aucun modèle réel ou transaction.
