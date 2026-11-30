# Auto-revue — dictée microphone, 30 novembre 2026

Revue de l’auteur, pas une revue indépendante.

## Constats corrigés
- Le callback `onstop` utilisait le stream global ; après annulation et nouvelle
permission, il pouvait arrêter le nouveau microphone. Chaque capture possède
maintenant son stream et son timer, même si la permission arrive tardivement.
- Une erreur MediaRecorder affichait un toast mais le fragment partiel pouvait
encore être envoyé. Les captures en erreur sont désormais définitivement invalidées.
- Changer directement de conversation ne réinitialisait pas toujours la voix :
le résultat était ignoré mais le bouton pouvait rester occupé. Annulation au
changement de fil avant le remplacement de la saisie.
- Une lecture synthétique pouvait être enregistrée. Elle est annulée avant
l’ouverture du microphone. Le brouillon demeure modifiable pendant la transcription.
- Le débit demandé passe de 24 à 64 kbit/s, avec mono et gain automatique demandés.
Ce sont des contraintes navigateur ; aucun test n’en déduit le comportement de
l’appareil physique. Limites 30 s / 500 Ko conservées.
- Le modèle base déforme des mots dans l’extrait humain public long. Small Q5_1
les restitue mieux sur cet exemple, mais coûte davantage de CPU. Modèle épinglé
par révision et SHA256, plafond vocal 640 Mo (processus Whisper seul mesuré à
470452 Ko RSS). Pas de modèle distant ni de facturation fournisseur.

- Silence numérique de 3 s : small inventait une phrase de sous-titres. Contrôle
PCM16 mono 16 kHz après décodage ffmpeg : au moins une fenêtre de 20 ms au-dessus
de -60 dBFS RMS. Silence refusé avant Whisper. Ce seuil ne remplace pas un VAD
et ne prétend pas reconnaître tous les bruits ambiants.

## Vérifications réalisées
Contrôles TypeScript/format/build et 50 tests backend réussis (un groupe PostgreSQL
hors périmètre ignoré). Quatorze suites navigateur réussies ; conversations et
capture revérifiées après la correction de génération/permission. Vraie chaîne
MediaRecorder → ASR avec voix humaine publique et vérification HTTPS déployée :
23,9 s après arrêt, brouillon conservé, silence rejeté et cookie QA révoqué.
Cinq services actifs, zéro redémarrage du service vocal, pic cgroup 492703744 octets. Aucune mission modèle et aucune modification des messages
existants. Le brouillon de l’essai vit seulement dans le contexte navigateur QA.

Le premier contrôle exact du verbe a échoué : « changer » devenait « changé ».
La réception utilise les mots clés et documente la variation de conjugaison ;
elle n’est pas présentée comme une transcription mot pour mot.

## Limites
Aucun enregistrement de la voix du propriétaire disponible. Pas de validation du
microphone physique, Bluetooth, de son accent ou du navigateur exact. Les quelques
extraits ne constituent pas une évaluation générale du modèle. La transcription
locale reste différée après arrêt, limitée à 30 s et à une seule requête à la fois.
