# Connexions MCP communes et noyau requis

Une même liste et un même composant pour les services du compte et les ajouts MCP :
nom, état, outils autorisés/découverts, portée, ouverture du même overlay de gestion.
Les écrans métier restent spécifiques ; la provenance du serveur ne change pas la
présentation de sa connexion. Réutiliser Onde et les overlays existants.

## Noyau

Projets, Mémoire et Conversations sont requis par Nora. Le Coffre et les serveurs
ajoutés restent facultatifs. Une règle de domaine centrale détermine ce statut,
renvoyé par le backend ; aucune préférence navigateur ne peut le modifier.

Un service requis ne peut être suspendu, supprimé ou déconnecté du profil par une
route détournée. Une ancienne suspension locale est réactivée sans modifier les
credentials ni les droits modèle. Si la clé avait été retirée, proposer Reconnecter ;
ne pas fabriquer de credential ou relancer une connexion humaine implicitement.
Remplacement de clé, déconnexion de session et changement de profil restent possibles.

La connexion applicative requise est distincte des outils autorisés au modèle :
les grants/portées et le mode d’exécution restent respectés. Aucun nouveau droit
modèle, notamment d’écriture, n’est autorisé par cette politique.

## Indisponibilité et onboarding

Un MCP indisponible affiche À vérifier/À reconnecter et une action de réparation. Le statut
Obligatoire reste visible. Une panne ne supprime ni conversation, file, reçu ou
profil et ne déclenche pas une boucle d’onboarding. Les opérations dépendantes
retournent leur erreur explicite ; les réglages et la réparation restent accessibles.
Une première connexion prépare le noyau ; les anciens accès manquants restent
signalés dans la liste sans rotation automatique des clés existantes.

## Réception

Tests : refus backend des suspensions/déconnexions du noyau ; coffre et ajouts
facultatifs toujours suspendables ; rotation, profils, grants et reprise préservés.
Parcours navigateur en 320/390/768/1440 : une présentation commune, overlay visible,
statuts/erreurs cohérents, aucune action de retrait du noyau, réparation disponible.
Types/format/build, tests backend, PostgreSQL isolé et suites navigateur pertinentes
sur nora-tests. Sauvegarde avant publication ; conserver credentials et données.
