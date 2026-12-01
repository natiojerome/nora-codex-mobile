# Profils Nora et gestion des connexions — 30 novembre 2026

> Le fonctionnement global du profil actif décrit ici est remplacé par [Séparation complète des profils](SEPARATION-COMPLETE-PROFILS.md), livrée le 1 décembre 2026.

## Décision
Profils séparés explicitement choisis par Jérôme : un compte MCP, ses accès,
conversations, corbeille, mémoire/projets distants, politique outils et personnalité.
Le profil existant conserve ses données et workspace. Nouveau profil : historique
vide, espace personnel distinct. Fournisseurs LLM/voix et skills installés restent
communs à cette installation, indiqué dans l'interface. Pas de migration de messages
ni d'adoption des données d'un autre compte. Le profil actif est commun à cette
installation ; les anciennes sessions navigateur ne donnent pas accès au nouveau.

## Plan
1. Persister les profils privés et activer un profil après authentification MCP.
2. Cloisonner les requêtes runtime avec une portée compte dérivée du cookie côté
   gateway, et PostgreSQL RLS ; worker administratif non cloisonné pour sa file.
3. Conserver les données historiques dans le profil initial, empêcher le rattrapage
   MCP d'adopter un autre profil. Bloquer le changement pendant une demande active.
4. Ajouter par service déconnexion locale durable, reconnexion/renouvellement via
   mot de passe du compte, remplacement d'une clé vérifiée par le portail.
5. Réorganiser Connexions : profil et compte en tête, une carte par service, lecture
   par Nora dans Projets/Mémoire, détails outils repliés, modals et états d'attente.
6. Tests isolés backend/PG/navigateur, auto-revue, sauvegarde, déploiement et GitHub.

## Contrats et erreurs
Les secrets ne sont jamais retournés, journalisés ou persistés dans le navigateur.
Déconnecter enlève l'accès de cette installation sans révoquer une clé sur d'autres
clients ni effacer les données. La reconnexion réactive explicitement le service.
Le login ordinaire ne réactive pas un service déconnecté volontairement.
Remplacement : authentifier le compte, vérifier service/propriétaire via le portail,
stocker atomiquement la clé créée pour ce service ; en cas d'erreur, ancien accès conservé.
Remplacement par création d’une nouvelle clé via authentification du compte dans\nle modal ; aucune importation de clé arbitraire sans preuve de propriétaire.
Issue réseau inconnue : pas de relance automatique créant une nouvelle clé.
Un changement de profil exige le mot de passe cible et ne copie pas les données.
Ancien cookie/URL/idempotency-key, pagination, archives et accès directs doivent
respecter l'isolation. Les opérations déjà commencées finissent sur leur profil.
La sauvegarde des profils inactifs attend leur réactivation ; aucun mélange de clés.

## Réception
Premier profil intact ; second compte vide ; A/B/A, mauvais mot de passe, reload,
ancien onglet/cookie, clé étrangère/incorrecte, déconnexion/reconnexion et préférence
outils persistées. Pas de changement des vrais accès pendant la qualification ;
fixtures pour les mutations. Captures 320/390/768/1440 sans débordement.
