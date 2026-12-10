# Raccordement du MCP WhatsApp existant

## État observé et périmètre

Le MCP HTTPS https://whatsapp.natio.re/mcp est déjà utilisé par Nora : douze outils,
session GOWS WORKING vérifiée. Réutiliser ce service et sa session pour le compte
existant dans l’app, sans nouveau serveur ni nouvel appairage. Git reste suffisant
pour synchroniser le dépôt GitHub ; aucune CI ou nouvelle intégration GitHub.

## Contrats et accès

Connexion externe standard dans le registre du compte, authentification bearer.
Le secret existant transite uniquement entre processus et services via SSH/HTTPS,
est enregistré dans le coffre chiffré existant par le formulaire privé et référencé
par la connexion ; aucun secret dans le chat, les preuves ou les sources.
Les autres profils n’héritent pas de cette connexion. Catalogue de douze outils,
dix autorisés : statut, conversations, messages, médias, exports et recherches
importées, envoi de texte et de média. Appairage et préparation de session non
accordés aux modèles. L’envoi disponible comme outil ne constitue pas un mandat
d’envoi spontané ; les instructions de l’utilisateur restent applicables.

## Erreurs et réception

Échec d’authentification, coffre non raccordé ou erreur du service : rendre le
blocage explicite, ne pas refaire l’appairage ni créer un autre compte. Versions
CAS et identifiants d’opération stables ; une connexion unique pour cette URL.
Vérifier registre et catalogue effectifs, conservation des autres connexions,
accès au runtime du worker et statut réel sans lire de conversation ni envoyer
un message. Révoquer la session opérateur temporaire après contrôle. Pas de nouvel
écran WhatsApp livré : accès via les outils du chat et la page MCP existante.

## Limites

La session personnelle existante est mono-compte. Ce raccordement ne qualifie pas
un service WhatsApp multi-utilisateur ni une nouvelle sauvegarde de ses données.
Les outils d’envoi existants n’ont pas ici de nouveau contrat d’idempotence : ne
pas rejouer aveuglément un envoi dont l’issue est inconnue.
