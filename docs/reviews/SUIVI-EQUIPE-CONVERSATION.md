# Auto-revue — suivi du travail de l'équipe

Auteur de l'implémentation ; pas une revue indépendante.

## Constats et correction

Le test de transition automatique échoue avant correction : le nombre de lectures
reste à un après six secondes. L'état n'était relu que sur geste manuel. Le parent
waiting était affiché comme une attente générique de capacité, et le modèle enfant
communiqué dans le contrat n'apparaissait pas dans le suivi.

Le suivi visible relit maintenant son contexte à cinq secondes de fraîcheur minimum,
avec un seul poll en vol. Le minuteur local ne fait aucune requête hors fenêtre de
suivi, page masquée, autre compte/route, revue humaine ou action manuelle. Une phase
ready sans enfant actif arrête les lectures automatiques. La commande Actualiser
reste disponible. La clôture, le journal et les confirmations versionnées existants
sont conservés ; aucune écriture de modèle, d'agent ou de file n'est ajoutée.

Les lectures parent portent un numéro local : une réponse ancienne n'écrase pas
une lecture manuelle plus récente et ne publie pas d'erreur tardive. Le compte,
l'instance de fenêtre et sa route sont revérifiés après la réponse. Les requêtes
déjà envoyées ne sont pas annulées ; leurs réponses sont ignorées après fermeture
ou départ. Une erreur laisse les derniers rapports affichés et est résolue à la
lecture suivante. Aucun toast périodique ni rafraîchissement complet de la page.

La vue expose phase, comptes réellement observés et modèle effectif lorsqu'il est
fourni. Rapports ouverts identifiés par enfant et cartes DOM stables ; une réponse
identique ne relance pas le rendu. Les modèles longs sont sécables dans le suivi
et la revue. Les mêmes libellés de phase parent servent au chat, aux listes et au
détail ; un statut terminal d'échec conserve son libellé d'échec.

## Validation

Quatorze contrôles navigateur : transitions automatiques, rapport ouvert/brouillon,
visibilité, indisponibilité/reprise, poll retenu sans chevauchement, lecture manuelle
prioritaire, vérification humaine sans poll/écriture, fermeture tardive, navigation
avec fil/brouillon conservés, arrêt ready, quatre formats et modèle long, annulation
et refus de clôture sans confirmation, conflit de version, preuve indisponible,
réconciliation d'une clôture perdue et expiration de profil. Le validateur et la file
serveur n'étant pas modifiés, aucune nouvelle migration ni qualification PostgreSQL
n'est nécessaire. Les preuves UI utilisent un moteur synthétique sans génération.

La limite existante d'un lot de quatre spécialistes, sans sous-délégation et avec
workspace partagé sérialisé, reste applicable. Ce lot améliore le suivi et ne prétend
pas avoir introduit un nouvel ordonnanceur ni qualifié une nouvelle exécution LLM.
