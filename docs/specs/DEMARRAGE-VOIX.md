# Démarrage de la dictée native — 30 novembre 2026

## Problème et périmètre
Chaque appui crée et initialise un app-server Codex. Mesurer clic → micro prêt
séparément de micro prêt → premier texte. Conserver un processus initialisé après
une capture réussie, au maximum deux minutes au repos. Aucun préchauffage modèle,
audio, session WebRTC, fil ni verrou SQL au repos. Premier démarrage toujours à
froid. Le protocole vocal et le composeur restent inchangés.

## Contrats et cycle de vie
Une capture = une offre, un fil éphémère et une réservation de file. Nouveau fil à
chaque fois : aucun historique ni prompt d'une capture repris. Initialiser le
transport et vérifier permissions, compte ChatGPT et inventaire MCP avant usage.
Au stop : fermer le WebRTC navigateur comme avant ; arrêter le sideband natif,
interrompre tout tour backing, désabonner le fil avec délai d'unload zéro et attendre
thread/closed avant de libérer la réservation. Si fermeture impossible, timeout,
perte SQL/processus ou erreur : tuer le processus, libérer puis repartir à froid
au prochain clic volontaire. Ne pas rejouer une capture automatiquement.

Le processus sans fil est réutilisable deux minutes, puis détruit. Invalider ce
processus avant toute modification du fournisseur, du compte ou des skills et au
shutdown. Pas de cache du modèle choisi ni du statut d'autorisation utilisateur.
Stop ancien/tardif reste sans effet sur la capture suivante. Les limites mémoire
et permissions natives restent inchangées. La queue est disponible entre captures.

## Réception et plan
1. Mesurer le comportement déployé avant modification (voix humaine et silence).
2. Implémenter processus borné et retrait des fils, sans changer l'API publique.
3. Tester réutilisation, fils isolés, réservation/libération, erreurs, annulation,
   timeout de fermeture, expiration et invalidation ; tests navigateur existants.
4. Contrôles TypeScript/format/build/backend et PostgreSQL isolé ; auto-revue.
5. Déployer, mesurer clic → micro prêt à froid puis à chaud avec même serveur,
   même protocole HTTPS et source audio. Vérifier libération SQL et absence de fil
   ou d'activité modèle au repos. Rapporter les durées observées sans promettre
   le même gain sur réseau mobile. Documenter les limites et sauvegarder GitHub.

## Résultats déployés
Sur le même serveur et HTTPS Chromium : avant, clic → micro prêt 5 204 ms
(voix humaine) et 4 520 ms (silence), deux démarrages à froid. Après : 5 134 ms
à froid, puis 3 134 ms à chaud. Backend mesuré : préparation 3 373 → 991 ms ;
négociation native 665 puis 882 ms. Le processus a réellement été réutilisé.
Finalisation 1,8 puis 1,6 s ; transcription humaine et silence réussis. La file
SQL est libre au repos et aucune mission créée. Comptes QA révoqués.
Deux captures par version : observations ponctuelles, pas un benchmark statistique.
Le premier appui et un appui après expiration restent à froid.
