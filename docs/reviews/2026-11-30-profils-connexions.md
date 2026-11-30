# Auto-revue — profils et connexions, 30 novembre 2026

Auto-revue, pas une revue indépendante. Spec préalable : PROFILS-ET-CONNEXIONS.md.

## Constats et corrections
- Le compte actif, les credentials et les préférences outils sont persistés dans
  des fichiers privés par profil. Le profil original reste en place, sans déplacer
  ni réécrire son historique ; un pointeur atomique désigne le profil actif.
- RLS sur sessions, missions, événements, tentatives, reçus et outbox. Le gateway
  écrit lui-même X-Nora-Profile après authentification. L'API administrative sans
  portée conserve son accès opérateur ; son jeton n'est jamais envoyé au navigateur.
- Pool : portée installée sur chaque connexion empruntée et remise à zéro avant
  restitution, y compris après erreur ; tests concurrents et HTTP avec deux comptes.
- Le changement exige l'authentification cible. Les requêtes gateway sont drainées
  et les missions non terminées bloquent l'activation. Les anciens cookies échouent.
- Rattrapage MCP limité au profil propriétaire ; les identités MCP existantes sont
  conservées. Worker partagé, sauvegarde des profils inactifs en attente.
- Nouveau workspace personnel préparé par le broker avec identité du compte ;
  les projets distants gardent leur identité vérifiée. Personnalité et politique
  par défaut séparées ; fournisseurs LLM et skills installés restent communs.
- Déconnexion persistée, login ordinaire sans réactivation implicite. Renouvellement
  seulement après auth du même compte, nouveau token du service exact ; erreur
  conserve l'ancien accès. Pas de révocation des clés utilisées par d'autres clients.
- Aucun secret dans rapports, storage navigateur ou logs. Le mot de passe est vidé
  avant l'attente réseau et n'est pas conservé en state.
- Défaut de test corrigé : les boutons submit de modal sont dans son footer commun,
  il faut les viser par form=connection-form, pas comme enfant du formulaire.
- Rollback d'un ancien API/gateway/worker refusé après création d'autres profils
  si cette version ne sait pas les cloisonner. RLS ne remplace pas le sandbox OS.

## Validation et limites
68 backend et 22 PostgreSQL isolés passent ; check et build. Parcours ciblé :
déconnexion annulée, renouvellement refusé, effacement du mot de passe,
déconnexion/reload/reconnexion et A/B/A ; captures 320/390/768/1440.
Écran et modal 320 relus. Suites complètes et contrôle réel consignés après exécution
dans QUALIFICATION.md. Pas de changement des vrais comptes/clés pour les essais.
Profils locaux connus, pas de suppression de profil dans ce lot. Import de clé
arbitraire non proposé sans preuve de propriétaire : renouvellement via le portail.
Changer de profil est une action sur l'installation, pas un multi-utilisateur
simultané. Les comptes supplémentaires existent déjà sur le serveur MCP.

Dernière correction de revue : les outils du worker sont résolus avec le propriétaire
persisté de la session, et non le profil actif du gateway. Un appel API opérateur
pour un profil inactif ne reçoit donc jamais les accès du profil courant. Tests de
résolution explicite A/B et compte inconnu, sans modèle ni modification réelle.


Validation finale : 68 tests backend, 22 tests PostgreSQL isolés et 16 suites
navigateur réussis ; check, format et builds validés. A/B/A, mauvais mot de passe,
reconnexion refusée, persistance des déconnexions, cookies et origine, isolation
des URLs/corbeille/reçus et requêtes concurrentes par pool testés sans modèle.
Captures et preuves : qualification/profiles-connections et
qualification/ui/connections-profiles. Revue des deux captures 320 px effectuée.

Déploiement : sauvegarde SQL privée préalable, migration 010 et API/gateway/worker/
assets publiés. Contrôle HTTPS 37 routes × quatre formats, aucun débordement,
assets conformes, QA révoquée, zéro appel modèle ni modification des vrais accès.
Dix conversations et 44 messages toujours identiques au MCP ; quatre anciennes
copies vides restent archivées. Dernière correction du worker redéployée après
nouveaux tests backend ; sauvegarde réelle revérifiée. Services sains, brokers
moteur/voix inchangés. Pas de validation sur téléphone physique.
