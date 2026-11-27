# Conversations, modèles et réactivité — 27 novembre 2026

## Défauts observés
Le rendu remplace toute la page. Le polling relit le moteur et les capacités même sans modification. Le journal attend un tableau alors que l’API retourne une page. Les conversations dépendent des 100 dernières missions globales. Le sélecteur du composeur modifie le défaut de l’installation ; les prix et capacités ne traversent pas le contrat.

## Plan de réalisation
1. Persister une sélection fournisseur/modèle/effort sur chaque demande, immuable après envoi. La dernière demande constitue le choix de la conversation ; une sélection avant envoi reste un brouillon. Charger l’historique avec un filtre session et indexer les conversations indépendamment de la page globale.
2. Valider chaque sélection contre le catalogue réel, transmettre au worker, reprendre le fil pour un modèle du même fournisseur ; bifurquer l’historique Codex au changement de fournisseur. Les protections du moteur restent obligatoires.
3. Fournir un catalogue avec recherche, filtres gratuit/outils et tris alphabétique/prix/contexte. Afficher prix entrée/sortie par million de tokens, prix inconnu explicitement et abonnement distinct du gratuit. Séparer le choix conversation du défaut de l’installation.
4. Mettre à jour le DOM en conservant les éléments existants, le focus et les saisies. Réduire les requêtes répétitives. Rendre les opérations visibles avec progression, erreurs et confirmations. Refaire le menu pour le téléphone.
5. Brancher dictée et lecture vocale sur les capacités réelles du navigateur, avec états permission/écoute/erreur ; aucune reconnaissance vocale universelle ne sera prétendue. Documenter le besoin de transport vocal serveur pour les navigateurs incompatibles.
6. Exposer les connexions MCP réellement disponibles avec découverte de leurs outils et erreurs ; distinguer consultation des données et utilisation par le moteur. Ne pas annoncer des outils accessibles au modèle si son adaptateur les refuse.
7. Vérifier les contrats, PostgreSQL isolé, parcours navigateur petit écran et auto-revue avant déploiement.

## Contrats et erreurs
`MissionInput.engine` optionnel : provider parmi chatgpt/openai-api/openrouter, model non vide, effort nullable. Snapshot persisté dans JSONB, jamais de clé API. `displayPrompt` conserve le texte humain distinct des Prompts et pièces jointes. Liste des missions filtrable par session UUID ; index des sessions paginé. Paramètres inconnus refusés. Fournisseur déconnecté : LOGIN_REQUIRED ; modèle absent ou effort invalide : MODEL_NOT_AVAILABLE. Une erreur de fournisseur ne déconnecte pas le compte MCP. Les envois indéterminés gardent la même clé d’idempotence.

## Réception
- Deux conversations choisissent des modèles différents sans modifier le défaut global ; historique accessible au-delà de la page globale.
- Le worker reçoit le snapshot exact de la demande ; les reprises conservent ce snapshot.
- Prix absents jamais transformés en zéro ; abonnement ChatGPT jamais présenté gratuit ; filtres et tris utilisent les métadonnées.
- Polling et interactions conservent le textarea, son contenu, son focus et le défilement ; requêtes moteur limitées.
- Un retour est visible pendant une opération réseau et après succès/échec.
- Sur 320px, sélection et menu utilisables sans défilement horizontal.
- Dictée sans envoi automatique, lecture interrompable, erreurs et incompatibilité expliquées.
- MCP : outils réellement découverts ; droits et disponibilité moteur décrits exactement.

## Pont MCP livré dans ce lot
Le propriétaire peut activer deux outils Projets en lecture : recherche et fiche. Activation persistée dans le dossier privé de la passerelle, lue par le superviseur du worker. Les identifiants ne passent ni dans le JS public ni dans l’environnement du modèle. Outils dynamiques Codex enregistrés au démarrage des nouveaux fils ; validation Zod des arguments, limite de 12 appels, sortie bornée. Les outils mémoire/coffre sont découverts mais non exposés au moteur. Aucun proxy libre ni écriture distante par le modèle.

## Dictée serveur
Pour Brave et les navigateurs sans reconnaissance web, enregistrer jusqu’à 30 secondes avec MediaRecorder, puis transcrire localement via Whisper.cpp. Service Unix séparé sans credentials, utilisateur dédié, concurrence 1, mémoire/CPU bornées. Audio base64 limité à 500 Ko, décodage ffmpeg sans protocole réseau, fichiers temporaires privés supprimés après traitement. Aucun appel API vocal payant, aucune mission ni envoi automatique. La latence sur le serveur 1 vCPU doit être mesurée ; interface affiche « Transcription… » et garde le brouillon.

Mise à jour : la sélection avant envoi et le fil vide sont désormais durables au serveur ; le contrat initial de brouillon local est remplacé par CONTINUITE-ET-OVERLAYS.md et ../CONVERSATIONS.md.
