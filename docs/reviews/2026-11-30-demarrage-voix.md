# Auto-revue — démarrage de la dictée native

## Périmètre
Spec : docs/specs/DEMARRAGE-VOIX.md. Revue du diff par l'agent implémenteur,
non une revue indépendante. Aucun changement du composeur ni du transport audio.

## Points vérifiés et corrections
- Réutiliser le processus seul : nouveau thread éphémère et modèle courant à
  chaque offre, compte relu ; aucune session ou réservation au repos.
- Ne pas confondre thread/unsubscribe acquitté et arrêt : délai d'unload zéro,
  arrêt realtime, interruption backing et attente thread/closed. Fallback processus
  tué si le retrait n'est pas prouvé dans les cinq secondes.
- Les signaux émis par le frontend à la fermeture peuvent précéder POST stop :
  fermeture normale retire le thread ; erreur native conserve le chemin destructif.
- Annulation pendant ouverture : AbortController et fermeture RPC, sans replay.
- Perte SQL pendant ouverture/capture/retrait : processus détruit, libération une
  fois ; ne pas remettre en cache un processus devenu invalide pendant le retrait.
- Cache court (120 s), expiration/shutdown et invalidation avant mutation moteur.
- Journal technique limité à réutilisation et durées, sans SDP/audio/texte/compte.
- Les tests de processus utilisent un exécutable simulé avec traces de méthodes,
  identifiants de thread et PID : vérification indépendante de la simple valeur
  d'un booléen de cache. Les tests réels restent nécessaires avant conclusion de gain.

## Validation avant déploiement
TypeScript/frontières, format et build : réussis. Backend : 62 réussites,
1 groupe PostgreSQL sauté dans npm test. Tests dédiés : réutilisation et modèles,
TTL, invalidation, crash, retrait non acquitté, annulation et perte du bail pendant
capture ou retrait. PostgreSQL isolé : 16 pass ; suites navigateur dictée et conversations : pass.
Déploiement réel : réutilisation confirmée, fermeture et queue libre, mémoire
au repos bornée et aucun redémarrage du broker. Voix humaine et silence pass ;
5,134 s à froid puis 3,134 s à chaud, sessions QA révoquées.

## Limites
Premier appui reste à froid, fenêtre de réutilisation de deux minutes. WebRTC et
OpenAI sont renégociés à chaque capture ; leur délai réseau n'est pas supprimé.
Les mesures Chromium serveur ne représentent pas le microphone/réseau du téléphone.
Aucun dialogue bidirectionnel supplémentaire dans ce lot.
