# Auto-revue — publication durable des conversations

Revue du diff par l’agent auteur ; pas une revue indépendante. Spec :
PUBLICATION-CONVERSATIONS-MCP. Cette tranche publie des copies de succès locaux ;
elle ne reprend pas les messages d’un autre harness dans le moteur local.

## Invariants contrôlés

- Aucun fil existant activé par migration. Consentement par fil et clé dédiée
  Conversations. Le compte vient de la session navigateur ; le client ne peut pas
  le choisir. Le worker vérifie ce propriétaire avant d’utiliser les credentials.
- Métadonnées et requêtes figées dans PostgreSQL, génération à partir des succès
  durables, pas d’événement volatile susceptible d’être perdu après un crash.
- Une publication à la fois, indépendante des slots LLM. Token/bail local fence
  chaque commit ; un ancien worker ne peut avancer le journal après reprise.
- Toute émission rejoue son operationId et ses arguments exacts après coupure.
  Un ACK local perdu ne change ni fil distant ni UUID du message. Fin du tour et
  réponse atomiques côté MCP. LEASE_EXPIRED explicite renouvelle seulement le tour ;
  une issue inconnue ne le fait jamais. Aucun replay d’exécution de modèle.
- Pause sans effacement ; ACK déjà parti conservé même en pause. Reprise au bon
  stade. Aucune recréation de fil sur absence/revocation. Une séquence étrangère
  arrête la copie sans fusion/écrasement ; un append déjà accepté reste distant.
- Ni persona, ni instruction native, ni événements/outils transmis. displayPrompt
  est préféré au prompt composé ; le fallback historique est le texte déjà visible
  dans l’UI. Pas de détection magique des secrets présents dans ce texte.
- Plafond de requête 3,5 Mo avant émission sans troncature ; 413 définitif. Erreurs
  bornées et backoff ; aucune exception réseau ou donnée privée dans les logs.
- SDK et endpoint autorisés fixes, aucune route proxy arbitraire. Les nouveaux
  outils d’écriture restent internes au publisher, non exposés au modèle.
- Overlay Onde existant, consentement conservé après erreur, pagination historique
  MCP existante inchangée. Aucun second thème ou nouvelle dépendance.

## Limites assumées

Le titre/projet distant est un snapshot d’activation. Les dates MCP sont celles
de la publication ; l’ordre est celui des succès disponibles, donc une ancienne
mission rejouée plus tard peut apparaître plus tard. Échecs/annulations/partiels,
pièces jointes binaires, résumés et télémétrie ne sont pas exportés. Pas de fusion
bidirectionnelle, exécution sous bail distant ou reprise d’un autre harness.
La clé Conversations doit être autorisée depuis Connexions avant un essai réel.
Les tests synthétiques/PG/SDK ne valent pas qualification d’une publication en
production ; ce point est déclaré séparément dans les preuves et le compte rendu.

## Réception

49 tests backend réussis, groupe SQL explicitement ignoré hors URL dédiée ;
15 tests PostgreSQL isolés, 13 suites navigateur réussies. Tests partagés reprennent
les mêmes UUID après coupure, refusent un ancien worker, renouvellent seulement
un tour expiré, conservent l’ACK en pause, bloquent une séquence étrangère et
refusent le mauvais compte/absence de consentement. Overlay vérifié 320/390/1440px
et retesté après les derniers textes. TypeScript/265 frontières, format, builds,
trois gardes de publication et unités systemd contrôlés.

Migration 006 additive après sauvegarde privée ; API/moteur/passerelle/static
déployés, 37 routes. Contrôle HTTPS : empreintes identiques, overlay en lecture
seule sans activation, refus 401 sans cookie, session QA révoquée. Contrôle du
compte installé : autorisation Conversations absente, zéro publication activée
et zéro job. Aucun fil existant publié ; aucune écriture MCP réelle revendiquée.
Qualification de publication distante en attente de l’autorisation utilisateur.
Preuves : qualification/shared-publication et qualification/ui/shared-publication.
