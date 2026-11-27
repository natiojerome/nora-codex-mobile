# Auto-revue — conversations, catalogue, réactivité et voix

Revue effectuée par l’agent d’implémentation ; aucune revue indépendante n’est revendiquée. Spécification : `docs/specs/CONVERSATIONS-MODELES-REACTIVITE.md`.

## Défauts corrigés pendant la vérification
- Journal : le client attendait un tableau au lieu de la page API.
- Historique : un ancien fil hors de la page globale ne se mettait plus à jour ; lecture et polling sont maintenant filtrés par session. Index distinct des conversations.
- Envoi : changer de fil pendant la requête pouvait rattacher le résultat au mauvais état UI. L’origine et le snapshot sont capturés, la réponse ne déplace plus une autre conversation. La récupération après rechargement retrouve la session de l’envoi indéterminé et conserve la clé d’idempotence.
- DOM : une clé identique sur les boutons Copier/Relancer faisait disparaître Relancer ; seules les bulles sont indexées par mission. Les saisies restent attachées à leurs éléments.
- Catalogue : prix absents distincts de zéro, abonnement distinct du gratuit. Les frais annexes non nuls empêchent le label Gratuit. Une clé API OpenAI ne remplace plus l’OAuth ChatGPT. L’exclusion des variables de clés du shell inclut la nouvelle variable OpenAI.
- Cache MCP : invalider après une autorisation et lors d’une actualisation explicite.
- Voix : empêcher deux ouvertures simultanées, arrêter la capture en quittant le fil, ne pas envoyer un brouillon avant la fin de la transcription, supprimer les fichiers audio temporaires.
- Visuel : la capture a révélé un ancien sélecteur CSS plus spécifique qui supprimait les séparateurs de métadonnées ; correction et libellés raccourcis. Menu global accessible depuis le chat, options du fil dans ses réglages, fermeture distincte.

## Contrôles
25 tests backend hors PostgreSQL et 11 tests PostgreSQL isolés réussis. Parcours navigateur 320px : historique ancien, saisie pendant polling, deux modèles dans deux fils, filtres prix/outils, tri inconnu en dernier, capture MediaRecorder sans envoi automatique, changement de fil pendant un envoi, outils MCP et activation. Suites onboarding, configuration fournisseur et données distantes vérifiées séparément. Les preuves natives et le déploiement sont consignés dans QUALIFICATION après exécution.

## Limites explicites
- La dictée est une capture courte suivie d’une transcription ; ce n’est pas un dialogue vocal continu. Lecture vocale du navigateur. Microphone humain réel du téléphone à valider par l’utilisateur.
- Pont MCP : deux outils Projets en lecture, nouveaux fils seulement. Mémoire/coffre découverts, non exposés au modèle ; aucune connexion MCP arbitraire ou écriture agent ajoutée.
- Le choix avant envoi est un brouillon de l’appareil ; il est persistant côté serveur dans chaque demande envoyée. Titres et archives restent propres à l’appareil.
- Tarifs OpenAI et capacités non communiqués par les catalogues restent inconnus. Chaque modèle du catalogue n’a pas été appelé.
- Les scripts de migration restent réservés aux ajouts compatibles. Une restauration destructive de base est une opération distincte, jamais automatique.

## Essai natif avant publication finale
La transcription réelle synthétique et trois tours Codex ont réussi, dont changement de modèle et bifurcation vers OpenRouter gratuit. L’essai a révélé une notification de tokens héritée lors de la reprise : elle était comptée comme usage du nouveau tour. Correction : établir la base avant `turn/start`, ignorer ces notifications préalables et prendre en compte une remise à zéro au changement de fournisseur. L’icône de lecture vocale appartient au même catalogue SVG que les autres icônes.

La capture du catalogue réel a montré que le footer collant recouvrait la carte sur écran court. Le dialogue utilise désormais une colonne avec en-tête et validation fixes, zone catalogue défilante indépendante et contrôles de filtre sur une seule ligne.

Le catalogue est rendu par tranches de 60 cartes, avec recherche et tri sur l’ensemble des modèles reçus. Un essai avec 300 modèles vérifie l’affichage borné, l’extension à 120 et la recherche du 300e modèle.
