# Tempo — journal de pilotage
Nouvelle proposition complète demandée le 28 novembre 2026, après Clair.
Ce dossier est un livrable de conception en images, sans remplacement de l’application.

## Architecture
Aujourd’hui ouvre sur les décisions, les missions en cours et la suite prévue.
Le projet présente un plan de résultats. Le fil avec Nora sert à agir par la voix
ou au clavier. Une bande de commande sombre et compacte reste accessible ; le
menu réunit les fonctions secondaires. Une hiérarchie de titres, des lignes et
des espaces séparent le contenu, plutôt qu’une accumulation de cartes arrondies.
C’est une nouvelle organisation des parcours, pas une recoloration de Clair.

Nora est l’unique interlocutrice. Le suivi des délégations reste facultatif et en
lecture. Les douze personnages ont des prénoms, pas de spécialités attribuées.
Les activités affichées dans la mission sont une répartition d’exemple.

## Couverture — 24 vues majeures
| Planche | Écrans |
| --- | --- |
| [Quotidien](01-quotidien.png) | Aujourd’hui ; Projets ; Conversation ; Avancement |
| [Navigation](02-navigation.png) | Détail projet ; Conversations ; Menu ; Douze personnages |
| [Réglages](03-reglages.png) | Modèles ; Prompts ; Personnalité Nora ; Connexions MCP |
| [Compte et automatisations](04-compte-automatisations.png) | Connexion ; Fournisseur ; Routine sans LLM ; Événement |
| [Voix, données et reprises](05-voix-donnees-reprises.png) | Dictée ; Fichiers ; Mémoire ; File d’exécution |
| [Capacités et formulaires](06-capacites-formulaires.png) | Skills ; Source SKILL.md ; Ajout MCP ; Inscription |

## Enchaînements et portées
- Nouveau compte → inscription ou connexion au serveur MCP depuis Nora → choix et connexion du fournisseur → choix du modèle → Aujourd’hui.
- Aujourd’hui → projet → conversation existante → demande vocale ou texte → suivi facultatif → réponse de Nora.
- Menu → modèles : distinguer le modèle de ce fil, le défaut des nouveaux fils et les modèles des exécutants. Connecter un fournisseur n’est pas changer le modèle d’un fil.
- Options → prompt, ton ou pièce jointe → retour au même brouillon et même fil.
- Menu → skills → source ; connexions → ajout MCP en overlay, secret jamais affiché en clair.
- Automatisations → routine (avec ou sans LLM) ou événement ; portée et déclencheur restent configurables.
- Exécution interrompue → état explicite ; en cas de résultat inconnu, réconciliation avant nouvelle tentative.

## Relecture et limites
Relecture visuelle des planches effectuée : douze noms uniques, Nora seule
interlocutrice, compte non connecté sans coche de succès, modèle du fil explicite,
icônes principales distinguées, routine locale sans LLM illustrée par date -I.
Ce sont des exemples, pas des preuves de fonctionnalités raccordées.
Aucun compte, MCP, skill, agent ou automatisation créé par ces maquettes.

Restent à qualifier avant code : ergonomie réelle à 320 px, contraste, cibles
tactiles, scroll/clavier/safe areas et tous les états de chargement/erreur/vide.
Le libellé anglais « Scope » dans l’ajout MCP est à remplacer par « Portée ».
Les sources Markdown représentées sont illustratives ; le vrai SKILL.md devra
respecter son frontmatter standard. Les icônes et portraits ne sont pas encore
des exports individuels ou vectoriels prêts pour l’application.
Aucun test produit exécuté pour cette modification documentaire et graphique.

## Sources
- [Spécification](../../../docs/specs/TEMPO-PROPOSITION-COMPLETE.md).
- [Identités v2](../../identite-v2/CHARTE.md).
- [Prompts et corrections](prompts.json), outil image_gen.imagegen intégré.
- [Dossier visuel complet](INDEX.md).
