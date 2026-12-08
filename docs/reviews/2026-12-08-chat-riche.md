# Chat riche et formulaires — auto-revue

Revue personnelle du diff ; aucune revue indépendante revendiquée.
Périmètre et plan : docs/specs/CHAT-RICHE-ET-FORMULAIRES.md.

## Architecture et comportement

Marked et DOMPurify sont épinglés dans le workspace web, distribués localement
avec licences et sans références de maps mortes. Rendu dans chat-content, schéma
version1 dans chat-form-schema, présentation/réponses dans chat-forms. Le socle
serveur ne dépend d’aucun parseur DOM ni framework web. Le worker reçoit seulement
une consigne de présentation portable pour ses tours interactifs principaux.

Les réponses sont stockées comme messages ordinaires du même fil. Le composeur
ne se fait pas remplacer par le formulaire ; son texte et ses pièces jointes ne
sont ni transmis ni effacés par la réponse. Une clé de reçu stable est dérivée du
compte, du fil, de la mission source et du requestId. Un409 de réponse concurrente
est réconcilié par lecture de l’historique avant de libérer le reçu. Envoi inconnu
et vérification explicite réutilisent le même reçu, sans nouveau run automatique.
Les anciens formulaires deviennent inactifs après poursuite du fil ; les imports
restent en lecture seule. La demande native Codex bloquante n’est pas débloquée.

## Constats corrigés

- Les identifiants de questions tels que constructor sont supportés sans lire un
  prototype JS : dictionnaires sans prototype et valeurs vérifiées comme tableaux.
- Rendu et identification des formulaires utilisent les mêmes nœuds de code
  assainis, y compris les fences imbriquées ; pas de contrôle visible sans source.
- Le mode Tableau/Cartes avait son aria-pressed sans surbrillance visuelle ;
  classe selected ajoutée et capture relue sur320px.
- Aucun HTML modèle ne conserve scripts, iframes, SVG, styles, événements ou
  data-action. Les formulaires sont construits depuis un JSON validé, pas depuis
  un formulaire HTML libre. Liens validés ; images externes en liens pour respecter
  la CSP ; aucun faux accès à un explorateur /projects non raccordé.

## Qualification

Types628frontières, format, build40routes ;116backend réussis et1suite optionnelle
ignorée ;4gardes produit. Suites rich-chat, conversations, conversation-recovery
et conversation-import réussies. Captures320/390/768/1440 ; nom long, réponse
remplie, erreurs de validation, focus, tableaux/cartes/code/copie, HTML hostile,
formulaire single/multiple/text, double clic, rechargement, réponse incertaine et
conflit de reçu. Sélections sans prévalidation, min/max et formulaire invalide
vérifiés. Audit npm production :0vulnérabilité déclarée.

Les pièces jointes sont testées à partir d’un état client synthétique déjà joint.
Un essai via filechooser n’a pas donné d’événement dans la fixture headless ;
l’ouverture native de ce sélecteur n’est donc pas revendiquée comme qualifiée ici.
Les fonctions testées sont leur conservation et l’absence de transmission dans
une réponse au formulaire. Aucun appel LLM réel, aucune migration de l’ancienne Nora.

Publication réussie : statique atomique, worker idle, releases précédentes gardées,
horloge rétablie à son état initial. Smoke HTTPS avec données interceptées côté
navigateur, distinct des données utilisateur ; assets/CDP et consignes publiées
contrôlés séparément (71modules/0map). Cinq services actifs ; npm ci réussi. Rapports dans output/playwright/rich-chat et rich-chat-live.
Aucun contrat API, SQL, profil de sandbox ou credential modifié.
