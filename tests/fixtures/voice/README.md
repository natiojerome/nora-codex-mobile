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
