# Fréquence — interphone de travail

Index est jugé pas mal mais inadapté au projet Nora ; conservé comme référence
pour un autre usage non défini. Signal reste la piste appréciée à conserver.
Nouvelle proposition en images, sans changement du produit ni nouvelle démo web.

## Intention
Deux vues du même fil : écran vocal avec transcription modifiable avant envoi,
et vue écrite. Commande d’interphone fixe, modèle/prompts/options à portée du
pouce. Projet en plan opérationnel, agents configurés par lignes dépliables,
skills et personnalité distincts. Menu complet en overlay ; compte, fournisseur
et modèle de départ présentés dans une deuxième planche.

## Livrables et limites
usage.png : parler, lire/répondre, piloter, équipe. connexions.png : menu, compte,
fournisseur et modèles. Génération raster image_gen.imagegen intégré avec logo
et drone Nora comme références ; prompts complets dans prompts.json.

Ce sont des maquettes, ni captures du logiciel ni preuve d’un branchement vocal,
OAuth, MCP, fournisseur ou LLM. Données, états et contrôles sont illustratifs.
Avant implémentation : tester la géométrie à 320 px, le clavier, la place réelle de
la transcription, le contraste, les interactions et la cohérence des icônes.
Corriger les artefacts visuels : icône fournisseur/personnalité différente selon
les vues, doublon Envoyer/micro dans la vue Texte, variantes de date et nom du
skill Livraison, alignements et état du sélecteur Voix/Texte des pages hors fil.
Distinguer à l’implémentation le moteur LLM du fournisseur de voix, sans supposer
qu’un abonnement ChatGPT donne un service vocal tiers. Aucune validation de
style ou transposition finale n’est déduite de la demande d’alternative.
