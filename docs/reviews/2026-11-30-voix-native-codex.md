# Auto-revue — raccordement vocal natif Codex

Revue de l’auteur, pas une revue indépendante.

## Choix vérifiés
WebSocket refuse l’authentification ChatGPT ; cela ne vaut pas pour WebRTC.
WebRTC v3 : offre/réponse et RTP établis avec ChatGPT Pro, vrais transcrits reçus.
Code officiel lu au tag rust-v0.167.0. AVAS v3 n’accepte ni les paramètres audio
Realtime V2 ni la sortie texte seule : pas de schéma supposé.

Une délégation automatique était lancée même avec une consigne contraire ;
`clientManagedHandoffs` ne la désactive pas. Un acquittement `delegation:null`
n’est pas une preuve de suppression : un vrai essai a encore émis une délégation
client. La référence Live indique que les updates sont partiels et ne changent
pas le type de délégation. Les tours backing textuels restent dans la réservation
voix. Les outils sont interdits ; profil filesystem `/` refusé, seul cwd temporaire
lisible, HOME privé refusé. Arrêt fermé si un item outil est émis. Contrôle natif
positif sous profil témoin, puis refus des lectures/écritures sous profil voix.
Un garde « stop au turn/started » coupait donc la dictée en fin de phrase et a été
remplacé par le garde outils. Le test réel exige aussi un toast sans interruption,
pas seulement la présence partielle de mots. Le timeout d’ouverture du test réel
est 30 s ; une assertion par défaut de 5 s était trop courte pour un démarrage froid.
Le bouton reste une dictée dans le fil existant. Les réponses vocales natives
ne sont pas jouées ; pas de parité prétendue avec la conversation `/voice` entière.
Le modèle du fil reste celui de l’envoi volontaire.

## Défauts corrigés en revue/tests
- RPC accepté ne veut pas dire connecté : attendre started ET SDP, puis un vrai
canal WebRTC et session.started avant getUserMedia.
- Annulation pendant lecture du compte : une seule promesse de nettoyage. Une
réservation tardive est libérée avant tout nouveau run.
- Connexion SQL dédiée, verrou partagé avec la file, claim non bloquant. Refus si
jobs existants. Perte SQL interrompt la voix ; erreur d’un unlock détruit la
connexion pour éviter un verrou abandonné dans le pool.
- Cwd dans un tmp privé root:groupe moteur 0750. Le parent du socket root:nora-web
n’est pas traversable par le moteur ; ses permissions restent inchangées.
- Profil de permissions nommé validé par config/read ; aucun paramètre legacy
sandbox qui le remplacerait. UID moteur non-root, HOME interdit aux outils,
shell désactivé et inventaire MCP vide exigé.
- Permission/stop anciens ne ferment pas une nouvelle capture. Une offre tardive
pour un identifiant déjà annulé est refusée.
- Texte partiel conservé ; final remplace partiel sans doublon. Saisie/envoi
suspendus pendant la capture courte. Départ du fil/page ferme le micro.
- MediaRecorder/Whisper et Web Speech ne sont plus des replis implicites. Ancien
frontend retiré ; adaptateur local conservé pour l’historique/rollback.

## Vérifications et limites
Check/format/build/backend ; HTTP cookie/origine/Unix ; PostgreSQL isolé avec rôle
réel et déconnexion du détenteur ; tests navigateur simulés ; puis voix humaine
publique et silence via le produit déployé. Pas de secret/SDP/audio persistant.
Les transcrits des preuves sont publics et QA. Le sideband appartient au moteur, la session WebRTC au frontend : session.close
est envoyé explicitement, puis PeerConnection/micro fermés ; ping 2 s/timeout 5 s
non chevauchant et fermeture en arrière-plan. Test de perte de heartbeat réussi,
y compris sans AbortSignal.timeout dans le navigateur (compatibilité mobile).
Micro physique et réseau mobile du propriétaire à vérifier. Mémoire du broker : plafond 256 Mo, voix temporaire
et concurrence globale bornées, Whisper à désactiver après qualification native.

## Résultat final
54 backend, 16 PostgreSQL isolés, 14 suites UI et reprise ciblée finale réussis.
Qualification native des permissions avec témoin positif réussie. Produit réel :
voix humaine et silence réussis, dernier premier texte 4,916 s/finalisation 1,7 s,
aucune écriture de mission ou de message Nora ; ASR vocal et tours backing inclus
sur ChatGPT, aucune clé API séparée. Un temps verbal reste parfois modifié.

Dernier garde composeur : requestSubmit est refusé pendant capture/finalisation,
Prompts/pièces jointes suspendus, relance ferme d’abord le micro et restaure le
rendu. Tests ciblés après ces changements. La comparaison SHA-256 confirme que
les modules vocaux et les modules moteur déployés restent identiques à ceux du
dernier essai audio ; le contrôle HTTPS final vérifie tous les assets et cinq formats.
Whisper arrêté/désactivé, cinq services actifs, aucun OOM/redémarrage du broker,
aucun conteneur QA restant. Les captures et sessions QA sont fermées, cookies
révoqués ; les données utilisateur sont préservées. Code et preuves sauvegardés.
