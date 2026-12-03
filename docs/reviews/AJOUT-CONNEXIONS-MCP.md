# Ajout des MCP distants — auto-revue du 3 décembre 2026

Il s’agit d’une auto-revue du diff et des contrats, pas d’une revue indépendante.

## Contrat et séparation

Le module MCP ne dépend pas du moteur. Le contrat porte les permissions, le contexte et les erreurs sûres ; le SDK, le stockage et le réseau restent dans le module. La composition web gère un manager par profil ; le worker ne lit aucun secret MCP et passe par le courtier fixe. La présence d’un fichier de registre déclenche la lecture des outils à chaque tour interactif, sans config native Codex. Les quatre MCP intégrés conservent leurs opt-ins historiques.

## Défauts corrigés pendant la revue

- Le courtier refuse explicitement toute requête navigateur, même munie d’un cookie valide. Vérification du loopback, du secret opérateur, du profil UUID et de l’absence de cookie/origine. Deux routes POST seulement.
- Le retour OAuth externe n’a pas forcément le cookie Strict. GET public limité au bootstrap ; aucun code échangé avant POST même origine authentifié. State lié au profil, expirant et consommé une seule fois ; issuer conservé aussi avec client ID manuel.
- Les mises à jour OAuth relisent authVersion : une rotation concurrente ne peut pas rétablir les anciens credentials. Les changements de schéma/annotations invalident les grants affectés. CAS conserve le brouillon de l’utilisateur jusqu’à une relecture explicite.
- L’ajout perdu côté réseau est réconcilié par operationId sans renvoyer le secret. Deux connexions au même serveur peuvent correspondre à deux comptes, avec alias distincts utilisant l’UUID complet.
- Annulation transmise jusqu’à la file du courtier, vérifiée avant tout envoi. Un appel en attente annulé ne peut pas démarrer après la libération de la connexion.
- Reçu d’appel écrit avant envoi, empreinte arguments/contexte, résultat borné ou issue inconnue. fsync fichier et dossier ; persistance atomique bornée évitant un registre illisible. Aucune relance automatique d’une mutation incertaine, y compris après redémarrage.
- Les limites d’objets utilisent les octets UTF-8. DNS borné, adresse publique épinglée, redirections et réseaux privés refusés pour MCP comme pour OAuth.
- Masquage récursif des vraies clés/tokens ; token_type public n’est pas traité comme un secret, pour ne pas corrompre les schémas et les réponses.
- L’overlay de gestion privilégie outils et portée ; champs de connexion regroupés dans une section repliable. Recherche/commandes restent visibles, pagination bornée et vérification320/390/768/1440.

## Preuves et limites

SDK réel sur serveur synthétique public/Bearer/OAuth PKCE, erreurs, replay, expiration, profil différent, dérive de catalogue, idempotence, interruption et annulation. Chaîne moteur Codex simulé → courtier HTTP → SDK réel, sans requête LLM payante. Les fixtures et leurs secrets factices ne touchent aucun compte externe.

Les annotations du serveur sont des indications et ne prouvent pas qu’un outil est sans effet. Un serveur autorisé reste un tiers dont l’utilisateur choisit les accès. Aucun support stdio, réseau privé, client OAuth confidentiel, sous-agent/automatisation ou sampling/elicitation implicite revendiqué. La qualification ne certifie pas tous les fournisseurs MCP ou toutes les capacités des modèles.

Résultats exécutés et preuve de publication : docs/QUALIFICATION.md et output/playwright/mcp-connections.
