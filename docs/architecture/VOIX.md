# Voix — parcours actuel

Le micro de Nora utilise la dictée native Codex via WebRTC, avec la connexion
ChatGPT du profil actif. L'audio remplit le brouillon en direct ; il n'est pas
envoyé automatiquement au LLM de conversation. Le fournisseur texte peut donc
être différent de ChatGPT, mais la connexion ChatGPT reste nécessaire pour cette
dictée. La lecture des réponses utilise la synthèse du navigateur, interrompable.

Il n'y a pas de repli silencieux vers Whisper ou Web Speech. Le service local
historique de transcription reste dans le dépôt et ses qualifications datées ;
il n'est pas le parcours micro actuel. Cette intégration ne livre pas encore la
conversation vocale continue et bidirectionnelle de /voice.

Le broker privé et le client navigateur portent l'identité du profil, bornent
les sessions, ferment le micro à l'annulation et gardent les brouillons.
Les deux premiers démarrages ne sont pas nécessairement identiques : un processus
initialisé peut rester prêt 120 secondes, avec un nouveau fil vocal par capture.
Aucune session vocale permanente ou bascule payante n'est activée.

Contrats et preuves : [voix native](../specs/VOIX-NATIVE-CODEX.md),
[démarrage](../specs/DEMARRAGE-VOIX.md) et
[profils séparés](../specs/SEPARATION-COMPLETE-PROFILS.md).
L'émulation microphone et les contrôles de permissions ne remplacent pas un essai
humain sur le téléphone réel.
