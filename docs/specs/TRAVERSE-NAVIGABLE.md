# Traverse navigable

Demande : rendre la piste Traverse consultable au-delà des images, comme Signal.
Prototype distinct /lab/traverse/, sans changer le produit ni les autres pistes.

## Composition à réaliser
Navigation haute Journal / Dossiers / Équipe ; conversation à transcript ouvert ;
composeur vocal commun au bas des vues de travail, saisie clavier en secours.
Journal avec ticket de décision, suivis et reprises. Projet comme dossier :
objectifs reliés, onglets fichiers/équipe, actions contextuelles. Équipe avec
roster latéral sélectionnable et fiche de l’agent dans la même vue. Connexions
avec progression verticale et étapes terminées condensées. Logo/drone conservés.

## Contrat et états
Réutiliser les comportements locaux qualifiés de Prisme pour renommer, choisir
modèle du fil ou défaut, agents/skills/personnalités/prompts, formulaires overlay,
automatisations et connexions. Nouveau namespace localStorage. Rien de réel :
aucune API, voix, OAuth, MCP, validation de projet ou exécution LLM. Cartouche
Prototype permanente. Ne demander aucun vrai secret ; vider les champs de démo.
Le Journal doit rendre sa décision visible après validation locale, sans annoncer
un effet externe. Retour aux conversations depuis chaque vue et menu overlay.

## Réception
320×568 à desktop : pas de débordement horizontal, footer visible, menu compact,
roster/fiche lisibles sur petit écran. Tester enchaînements et reload, ticket local,
sélection agent, onglets projet, formulaires de connexion et erreurs/reprises ;
zéro /ui, aucune donnée saisie sensible persistée. Conserver les tests Prisme.
Relire les captures de l’implémentation et corriger les artefacts des images.
Publication atomique ajoutant seulement lab/traverse, comparaison des autres
fichiers byte pour byte. Revue de code et contrôles du dépôt avant commit.
