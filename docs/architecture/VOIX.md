# Voix indépendante du fournisseur

La dictée produit un brouillon texte. Le modèle choisi pour la conversation reçoit ce texte seulement après l’envoi humain. La lecture vocale utilise la synthèse du téléphone ou du navigateur et reste interrompable.

Le chemin principal enregistre en Opus/WebM, Ogg ou MP4 via MediaRecorder, limite l’enregistrement à 30 secondes et 500 Ko, puis appelle la passerelle authentifiée. Le BFF transmet à un service Unix séparé, exécuté sous `nora-voice`, sans accès à `/etc/nora`, `/var/lib/nora` ou aux projets. ffmpeg convertit localement en PCM16 mono 16 kHz ; Whisper.cpp base multilingue transcrit en français avec un seul thread. Les fichiers temporaires privés sont effacés même en erreur. Aucun service vocal payant.

Contrats : `GET /ui/voice/status`, `POST /ui/voice/transcribe {audio:base64,mime}`. Erreurs : VOICE_BUSY, VOICE_INVALID, VOICE_UNAVAILABLE, VOICE_NO_SPEECH. La passerelle conserve les contrôles cookie/origine. Le service privé refuse Origin et ne possède aucune route de proxy.

Si le service local est absent, la dictée Web Speech est utilisée lorsqu’elle existe ; certains navigateurs utilisent alors le service vocal de leur éditeur. Sans ces capacités, le micro du clavier reste disponible, avec une explication explicite. Aucun envoi automatique de la transcription.

Ce lot ne réalise pas un dialogue vocal continu, le full duplex ou des interruptions de génération à la voix. La transcription attend la fin de l’enregistrement. Les performances sont mesurées séparément du temps de réponse LLM.
