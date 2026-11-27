# Conventions de l’interface Nora

Contraintes exprimées par Jérôme le 27 novembre 2026. Elles s’appliquent aux prochaines maquettes et à leur réalisation, indépendamment du choix de thème. Le thème Station claire reste une proposition non validée. Les images ne constituent pas une qualification de l’application.

## Vocabulaire et icônes

Le libellé de la fonction est **Prompts**, identique dans le composeur, les réglages, le menu et la bibliothèque. Ne pas alterner avec Instructions personnalisées. La bibliothèque peut distinguer les prompts À insérer et Pour la conversation sans changer le nom de la fonction. Insérer remplit le brouillon, sans envoi automatique.

Les icônes conservent une seule signification : processeur = modèle, puzzle = skills, document = prompts, clé = outils, bouclier = autorisations, curseurs = réglages, plus/trombone = ajouts de contenu, micro = voix, doubles feuilles = copier, flèche circulaire = relancer, horloge = reset. Les mêmes composants et icônes seront réutilisés sur tous les écrans. Les boutons iconiques ont un nom accessible, une aide au toucher/clavier et une cible tactile confortable, même si le dessin est petit.

## En-tête commun

Le logo Nora reste présent dans le même en-tête sur tous les écrans, y compris la conversation et les écrans de réglages. La navigation et le titre suivent une structure commune. Dans la conversation, son titre est prioritaire ; le projet n’apparaît qu’une fois, en sous-titre. Nouvelle discussion est une action d’en-tête.

## Indicateurs compacts

Contexte, quota et prochain reset tiennent dans une seule ligne secondaire ouvrant les détails au toucher. Éviter un tableau de bord permanent à plusieurs rangées. Le quota résumé doit avoir une source et une fenêtre identifiables dans le détail, ainsi que les autres limites réelles communiquées (générales et propres au modèle). Ne pas additionner des pourcentages de fenêtres différentes.

Le détail conserve contexte en tokens/limite, toutes les fenêtres réellement disponibles, échéances complètes dans le fuseau utilisateur et fraîcheur des données. Les fenêtres 5 h et 7 j ne sont jamais supposées disponibles. Une donnée absente est marquée non communiquée, sans métrique inventée.

## Footers des messages

Toutes les métadonnées et actions tiennent dans un footer compact à l’intérieur de chaque bulle, distinct du corps :

- Utilisateur : date et heure, Copier et Relancer.
- Nora : date et heure, durée de réponse, tokens utilisés et Copier. Les détails des métriques s’ouvrent au toucher.

Aucun grand bouton Copier/Relancer occupant une ligne entière, aucun bloc statistique séparé gonflant la bulle. Le détail peut préciser entrée/sortie/cache, attente/exécution, modèle effectif et sous-agents selon les données disponibles. Conserver les dates complètes et leur fuseau dans l’aide détaillée.

Relancer conserve l’historique et la traçabilité ; une action externe d’issue inconnue doit être réconciliée avant répétition. Les règles de validation restent applicables.

## Réalisation et vérification

Les données visibles doivent provenir du moteur ou du fournisseur ; une image contenant des exemples n’autorise pas leur fabrication dans l’application. Vérifier sur petit téléphone la densité, les labels, les cibles tactiles, les longs titres, les footers et le clavier. Les arrière-plans partiellement masqués des maquettes de panneaux ne remplacent pas le composant de conversation défini ci-dessus.
