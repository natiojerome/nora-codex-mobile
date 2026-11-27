# Nora — Station claire, corrections v2

Proposition visuelle du 27 novembre 2026, non validée et non implémentée. Les valeurs, messages, fichiers, modèles et états des images sont des exemples, pas des données réelles.

- [Conversation : titre, santé, messages et composeur](conversation.png)
- [Réglages et prompts personnalisés](reglages-prompts.png)

Images produites avec imagegen intégré. Les prompts de génération et de correction sont conservés dans ce dossier. Cette proposition complète la piste v1 sans changer l’application en ligne.

## Règles de conversation proposées

Le titre de la conversation est l’information principale. Le projet n’apparaît qu’une fois, en sous-titre. Nouvelle discussion reste dans l’en-tête. Le nom, le fournisseur et le modèle effectivement utilisés restent inspectables, même quand le routage est automatique.

Icônes stables : processeur = modèle, puzzle = skills, document = prompts/instructions, clé = outils, bouclier = autorisations, curseurs = réglages, plus/trombone = pièces jointes/contexte, micro = voix, doubles feuilles = copier, flèche circulaire = relancer, horloge = reset. Le libellé accompagne les actions importantes ; l’icône seule ne porte pas une distinction essentielle.

Le bouton plus ouvre seulement les ajouts de contenu (fichier, photo, contexte). Les réglages de la conversation contiennent modèle, skills, outils, autorisations et instructions. Ils héritent du projet, avec exceptions visibles et réinitialisables. Ils ne doivent pas s’appeler Ajouter à la demande.

Prompts personnalisés : bibliothèque recherchable, création, édition, messages réutilisables et instructions. Insérer un message remplit le brouillon sans envoyer. Les instructions ont une portée explicite (conversation ici), peuvent être inspectées et désactivées ; elles ne changent pas silencieusement la configuration globale.

## Données visibles et provenance

- Contexte : pourcentage occupé et tokens utilisés / limite effective, lorsqu’ils sont réellement connus. Définir ce qui est inclus dans le calcul et l’effet d’une compaction ; ne pas utiliser un simple compte des bulles comme mesure complète.
- Quotas : pourcentage restant, fenêtre réelle, source et prochain reset. Afficher les limites générales et propres au modèle séparément quand le fournisseur les communique. Les fenêtres 5 h et 7 j dessinées sont des exemples et ne sont pas des constantes universelles. Ne pas inventer une fenêtre absente.
- Reset : heure/date dans le fuseau utilisateur, avec délai relatif et détail accessible ; le libellé court Reset lundi de l’image doit donner une heure/date complète au toucher.
- Messages : date et heure pour les deux auteurs, bouton Copier pour chaque message ; Relancer côté utilisateur.
- Réponse Nora : durée réellement mesurée et tokens effectivement communiqués. Détail accessible : entrée, sortie, cache si connu ; distinguer durée d’attente et durée d’exécution et préciser si le total inclut les sous-agents. Ne pas remplacer ces données par une estimation présentée comme certaine.
- Donnée absente : Non communiqué ou indisponible, jamais un faux zéro, pourcentage ou délai. Rafraîchissement discret et horodatage de la dernière actualisation dans le détail.

Relancer crée une tentative identifiable en préservant l’historique. Cela ne répète pas aveuglément une action externe d’issue inconnue ; réconcilier avant rejeu et conserver les autorisations applicables.

## Limites des images

Ces images explorent les éléments et la hiérarchie, sans qualifier une mise en page CSS, les zones tactiles ni le clavier sur appareil. Le bandeau de santé doit rester compact sur petit téléphone ; les détails s’ouvrent au toucher. Les bulles visibles derrière une feuille de réglages sont un arrière-plan illustratif ; la vue conversation est la référence pour les métadonnées et actions des messages. Le système final utilisera une bibliothèque d’icônes cohérente et des composants communs, pas des icônes redessinées séparément par écran.
