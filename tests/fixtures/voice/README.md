# Dictée synthétique française

`nora-fr.wav` reprend le WAV Piper généré pour la qualification du 26 novembre
(documentée dans qualification/voice/README.md et input-generation.json).
Texte : « Bonjour Nora. Lis le fichier mission. Donne le statut et le code. »
Ce n'est pas un enregistrement utilisateur. Aucun code secret dans cet audio.

SHA-256 : `5b3551ade1d7a1f55c74c4df4a43fba8326e982e4a67156176200b9f968e858c`.
Utilisé par scripts/qualify-voice-live.py pour éprouver l'authentification HTTPS,
le décodage WAV/WebM et Whisper installé, sans appeler de LLM ni générer de nouvel audio.
Le script vérifie l'empreinte et ne modifie pas ce fichier. Cet essai ne qualifie
ni le micro physique du téléphone, ni une voix humaine en environnement bruyant.

Le WebM/Opus est encodé en mémoire par ffmpeg à partir du même WAV ; aucune
génération vocale ni fichier temporaire supplémentaire n’est nécessaire.

## Voix humaine française

`minds14-fr-2.wav` : PolyAI, MINDS-14, sous-ensemble fr-FR, train,
ligne 2, chemin original `fr-FR~ADDRESS/response_16.wav`. Source publique sous CC BY 4.0 :
https://huggingface.co/datasets/PolyAI/minds14
Révision des assets : `40ce77cb32a384e4d50a568e1ec39ac804019d33`.
SHA256 : `c868f1cee9559c8b0f3e1924a38839d578cbab747f9d8d51eafcf88c33d1dd24`.
Audio non modifié. La phrase porte sur un changement d’adresse et les démarches
auprès de la banque. L’annotation du dataset est partielle : on contrôle les mots
clés effectivement prononcés, sans prétendre calculer un taux d’erreur global.
Ce fichier public ne contient pas la voix du propriétaire de Nora.
