# Voix native Codex — 30 novembre 2026

## Intention et réalisation
Raccorder le micro au backend natif de Codex, préserver Onde, les fils, les
brouillons et la sélection du LLM. Ordre : protocole généré, qualification native,
contrats privés, interface, tests/auto-revue, déploiement et tests réels.

Codex 0.167.0 : WebSocket réclame une clé API ; **WebRTC v3 AVAS fonctionne avec
l’abonnement ChatGPT connecté**. Lecture du code officiel au tag rust-v0.167.0
(`core/src/realtime_conversation.rs`, `codex-api/.../methods_frameless_bidi.rs`).
Le modèle vocal par défaut de cette version est gpt-live-1-codex ; son protocole diffère de Realtime V2.
Ne pas confondre RPC accepté, SDP obtenu, canal ouvert et audio transcrit.

## Parcours livré et limite de portée
Le bouton micro utilise ce backend natif pour remplir le brouillon en direct.
Correction puis envoi volontaire avec le LLM du fil, sans changer son fournisseur.
Les sorties/transcriptions assistant natives ne sont pas jouées ni envoyées comme
messages Nora. **Ce lot ne livre pas la conversation bidirectionnelle complète de
`/voice`**. Pas de Whisper ou Web Speech en repli implicite. Les comptes sans accès
ChatGPT disponible reçoivent une erreur ; aucune clé API payante n’est utilisée.

## Tours internes et permissions
`clientManagedHandoffs` ne bloque pas les tours backing. Un `delegation:null`
acquitté ne prouve pas leur suppression ; les essais ont montré des délégations
client malgré cet acquittement. Ne pas en faire une protection. La référence Live
indique que session.update est une modification partielle et ne change pas le
type de délégation :
https://developers.openai.com/api/reference/resources/live/primary-websocket#session.update

Les tours internes nécessaires à Codex restent dans la réservation voix. Leur
profil nommé `nora_voice` est validé par config/read : filesystem `/` interdit,
seul cwd temporaire vide lisible, HOME moteur interdit, réseau outils désactivé.
Shell/web/plugins/apps/sous-agents désactivés ; inventaire MCP vide exigé et requêtes
interactives refusées. Arrêt fermé si un item outil apparaît. UID moteur non-root.
Le contrôle natif hors LLM prouve une commande autorisée par un profil témoin puis
les refus de lecture canari et d’écriture avec le profil voix.

## Contrat et ressources
HTTP authentifié et socket privé : status, offer `{id:UUID,sdp<=65536}`, ping et
stop `{id:UUID}`. Rejeu de la même offre/id autorisé ; autre capture refusée pendant
un run. Stop ancien n’affecte pas un nouvel id. Identifiants annulés mémorisés
brièvement pour refuser les offres tardives. Aucun SDP/audio persisté ou journalisé.

Connexion SQL dédiée : réservation du verrou existant de la file ; claim non
bloquant. Refus si mission en cours/en attente. Libération après fermeture native,
y compris échec et perte SQL ; erreur d’un unlock détruit la connexion. Le script
de déploiement refuse aussi un verrou occupé. Plafond broker 256 Mo, swap borné.

Microphone ouvert après session.started, maximum 30 s ; capture native limitée à 60 s.
Le processus initialisé seul peut rester prêt 120 s entre captures : nouveau fil
éphémère par capture, retraite native acquittée avant libération du verrou.
Voir [Démarrage de la voix](DEMARRAGE-VOIX.md).
Pas de relance automatique d’une capture par Nora. Dernières syllabes : délai de finalisation 1,5 s.
Partiel remplacé par final sans doublon. Saisie/envoi suspendus pendant la capture,
annulation d’ouverture disponible. Changement de fil, déconnexion, arrière-plan ou
pagehide ferment micro et PeerConnection et envoient session.close. Ping privé
non chevauchant toutes les 2 s, timeout 5 s : perte de l’hôte coupe aussi le flux
WebRTC, dont la session appartient au frontend (détacher le sideband ne suffit pas).
Le brouillon reçu reste conservé dans le fil d’origine.

## Réception
Contrats cookie/origine/Unix/validation, erreurs asynchrones après RPC accepté,
annulation pendant permission et réservation, fichier privé inaccessible, outils
interdits, verrou perdu/libéré, texte final sans doublon, perte de heartbeat,
petit écran et choix du LLM conservé. Puis produit HTTPS avec voix française
humaine publique et silence, aucune mission/envoi automatique. Une réussite
partielle accompagnée d’un toast d’interruption n’est pas un essai réussi.
Le microphone physique et le réseau mobile personnel restent à vérifier.
