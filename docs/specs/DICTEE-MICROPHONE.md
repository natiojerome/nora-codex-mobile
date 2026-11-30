# Dictée microphone — 30 novembre 2026

**Historique :** le parcours produit décrit ici est remplacé par
[VOIX-NATIVE-CODEX.md](VOIX-NATIVE-CODEX.md). Whisper reste un adaptateur de diagnostic/rollback.

## Constat et plan
L’utilisateur signale un texte systématiquement déformé sur téléphone. Les anciennes
preuves WAV Piper et réponses simulées ne suffisent pas. Aucune voix de
l’utilisateur n’a été conservée : la cause acoustique exacte reste inconnue.
1. Mesurer base contre small quantifié avec de vraies voix françaises publiques.
2. Fiabiliser la capture MediaRecorder et vérifier le trajet navigateur → audio
encodé → ffmpeg → Whisper → brouillon, sans simulation de transcription.
3. Tester interruptions, annulation pendant permission, changement de fil,
erreur recorder, silence, et conservation de la saisie. Relire et déployer.

## Contrat
HTTPS et autorisation microphone nécessaires. Capture mono, traitement vocal
navigateur avec gain automatique demandé, Opus 64 kbit/s ou MP4 selon support.
Maximum 30 s et 500 Ko, jamais d’envoi automatique. Annuler la lecture synthétique
avant capture. Les données d’un enregistrement annulé ou en erreur ne sont jamais
transcrites. Chaque capture possède ses propres stream, timer et chunks ; aucun
callback ancien ne peut fermer le micro d’une nouvelle capture ni modifier un autre fil.
Arrêt volontaire : attendre le dernier dataavailable avant traitement. Indiquer
la limite de 30 s pendant l’écoute et signaler l’arrêt automatique. Les fichiers
audio serveur restent temporaires et sont supprimés même en erreur. Le PCM décodé
silencieux ou quasi silencieux est rejeté avant Whisper (fenêtres 20 ms, seuil
conservateur -60 dBFS RMS). Ce filtre n’est pas un détecteur général de parole.

## Réception et limites
Tests de régression navigateur avec panne et permission retardée ; test réel
MediaRecorder avec fichier vocal public comme source micro, puis vraie transcription.
Comparer texte attendu et obtenu, mesurer latence et ressources. Choisir le modèle
uniquement après mesure sur le serveur 1 Go et adapter son plafond mémoire si besoin,
sans sacrifier le reste du service. Aucun appel LLM payant. Le microphone physique
du téléphone et l’accent de l’utilisateur restent à confirmer sur son appareil.

## Mesure retenue
Small Q5_1, révision `0b364b566045a405be7225ee1e415a073e04da77`,
SHA256 `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb`.
Comparaison de trois extraits MINDS-14 français : `qualification/voice/model-comparison.json`.
12,6–16,2 s hors limite CPU du service, contre 2,9–4,6 s pour base.
Le test MediaRecorder corrige les mots clés mais comporte encore une variation
de conjugaison (« je vais changer » devient « j’avais changé »). Le test de
réception porte sur la conservation du brouillon et des mots clés, pas sur une
transcription parfaite ni un taux d’erreur mesuré.
