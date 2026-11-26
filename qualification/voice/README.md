# Qualification réelle — voix avec un fournisseur LLM tiers

Essai du 26 novembre 2026. **Chaîne vocale indépendante réussie sur une demande synthétique en français. Mode natif direct en échec dans la configuration testée.**

- [Écouter la réponse obtenue](audio/response.mp3)
- [Écouter l’entrée synthétique](audio/input-neural.wav)
- [Résultats machine, métriques et limites](results.json)
- [Conducteur Codex app-server](probe.mjs)
- [Rejouer la chaîne avec les outils locaux installés](run-chain.py)

## Ce qui a réellement tourné

1. Une voix synthétique locale Piper prononce : « Bonjour Nora. Lis le fichier mission. Donne le statut et le code. »
2. Whisper.cpp, modèle `base` multilingue sur CPU, transcrit le véritable WAV : « Bonjour Nora, lit le fichier mission, donne le statut et le code. »
3. Le texte reconnu est transmis à **Codex CLI 0.167.0, via son app-server natif**, avec `nvidia/nemotron-3-ultra-550b-a55b:free` chez OpenRouter. Le prix prompt/completion/requête est revérifié nul dans le catalogue avant l’appel. Aucun repli payant.
4. Le modèle appelle réellement l’outil de commande de Codex pour lire `mission.txt`, fichier d’essai contenant un code aléatoire créé après la génération audio et donc absent de l’entrée.
5. La réponse est : **« Statut : Le dossier est prêt. Code : 7499. »** Le conducteur vérifie code exact, lecture par outil réussie et tour terminé.
6. Piper convertit la réponse réelle en WAV, puis MP3. Le MP3 se décode entièrement. Une seconde reconnaissance sur le son de sortie retrouve « Le dossier est prêt » et **7499**. Elle écrit « Statue » pour « Statut », ce qui montre que le roundtrip n’est pas une transcription littérale parfaite.

Codex n’a pas été remplacé par un appel direct au LLM : sa boucle agent et son outil de lecture sont effectivement utilisés.

## Mesures de cet essai

| Élément | Observation |
| --- | --- |
| Étape LLM + outil | 7,541 s, du lancement du tour à sa fin |
| Synthèse de la réponse | environ 0,799 s |
| Audio produit | environ 5,06 s de parole ; MP3 encodé environ 5,12 s |
| Tokens communiqués par Codex | 6 933 en entrée, 134 en sortie, dont 73 de raisonnement |
| Modèle payant | Aucun appelé ; tarif catalogue du modèle gratuit vérifié |
| Calcul vocal | Local, sans API audio distante ni GPU, au plus 2 cœurs affectés |

Ces mesures ne donnent **pas** une latence de conversation temps réel : elles excluent notamment le temps de parole initial, la reconnaissance d’entrée, le transport téléphone et les interruptions.

## Mode vocal natif Codex

La méthode expérimentale `thread/realtime/start` existe bien dans le protocole généré depuis la version installée et accepte un transport WebSocket ou WebRTC. Le test utilise un thread éphémère configuré sur OpenRouter, une sortie `audio`, le protocole `v3`, et aucun identifiant ChatGPT copié.

L’accusé de réception RPC est vide, puis un événement `thread/realtime/error` arrive : **`404 Not Found: realtime websocket handshake failed`**. Aucun audio n’est produit. L’accusé de réception ne constitue donc pas une session vocale réussie.

Cela qualifie l’échec de **ce raccordement direct**, pas une impossibilité universelle de la voix Codex avec tout fournisseur. Un service vocal séparé, une autre authentification ou une autre configuration pourrait changer le résultat ; ce montage n’a pas été testé ici.

## Échecs de préparation conservés

- eSpeak-ng + Whisper `tiny` a produit une transcription inexploitable.
- eSpeak-ng + Whisper `base` a également déformé la phrase.
- Le binaire Piper autonome épinglé à la publication `2023.11.14-2` rejetait cinq entrées diphtongues anglaises multicaractères dans la configuration récente de la voix française. Une copie de configuration retire ces cinq entrées pour cet essai français ; les poids ONNX sont inchangés. Les entrées retirées et les empreintes originales/adaptées sont enregistrées.
- Le passage à la voix neuronale Piper + Whisper `base` a donné une demande exploitable puis la chaîne complète a réussi.

Cette adaptation permet une preuve technique locale ; elle n’est pas une sélection de pile vocale de production. On privilégiera un moteur et des modèles officiellement compatibles pour le produit.

## Isolation et limites

Configuration Codex habituelle inchangée, vérifiée par empreinte avant/après. Home Codex éphémère supprimé. Clé existante lue depuis son fichier privé, injectée uniquement dans l’environnement du processus, jamais copiée dans le workspace. Aucun identifiant ChatGPT copié. Analyse des fichiers d’essai : clé absente. Aucun projet, souvenir ou compte utilisateur modifié, uniquement un fichier de test synthétique lu.

Ce test ne qualifie pas le microphone réel, les permissions navigateur/mobile, une voix humaine avec bruit/accent, le full-duplex, les interruptions, le streaming, les reprises après coupure, d’autres modèles ou la qualité perçue à l’écoute. La preuve automatique porte sur le décodage audio et la conservation du contenu, pas sur une écoute humaine réalisée par Nora.

## Rejouer

Le conducteur suppose les outils vocaux déjà installés dans un cache privé et une clé OpenRouter existante. Il refuse les modèles dont le prix catalogue n’est pas nul.

```sh
python3 qualification/voice/run-chain.py --live
```

La relance crée un nouveau code d’essai et remplace les fichiers de résultat de la qualification ; elle effectue de vraies requêtes au fournisseur. Elle n’est pas nécessaire pour consulter les preuves actuelles.

## Références

- [Documentation officielle : trois étapes vocales remplaçables](https://developers.openai.com/api/docs/guides/voice-agents#build-a-chained-voice-workflow)
- [Documentation Codex : disponibilité conditionnelle de /voice](https://learn.chatgpt.com/docs/developer-commands#talk-to-codex-with-voice)
- [Whisper.cpp : implémentation utilisée](https://github.com/ggml-org/whisper.cpp), commit `79b11911d9d38c4be2fc7dc8b4efeff3324c090f`.
- [Piper : binaire autonome utilisé pour l’essai](https://github.com/rhasspy/piper/releases/tag/2023.11.14-2).
