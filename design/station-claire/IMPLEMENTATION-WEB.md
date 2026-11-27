# Interface web Nora — périmètre opérationnel

L’application publiée expose **33 écrans réellement utilisables**. Les anciennes
128 vues décrivaient des concepts ; elles ne sont plus servies comme produit.
Le catalogue et le mode design ont été retirés, y compris par lien direct.

[Application](https://dev.natio.re) · [Specs](../../docs/specs/UI-OPERATIONNELLE.md) ·
[Plan](../../docs/plans/NETTOYAGE-UI.md) · [Revue](../../docs/reviews/REVUE-NETTOYAGE-UI.md).

## Parcours conservés

Compte MCP et fournisseur ; QG ; recherche des demandes chargées ; conversation
texte, copie/relance/arrêt, pièces jointes texte, archives locales ; activité et
journal ; Projets MCP ; Connexions et historique partagé autorisé ; Prompts
locaux ; préférences d’affichage ; session ; diagnostic réel et export JSON.

Les Prompts et les archives restent locaux. Les nouveaux messages ne sont pas
encore synchronisés au MCP Conversations ; la lecture d’un historique déjà
partagé demeure distincte. Aucun bouton ne promet cette synchronisation.

## Corrections visuelles

Header Nora et drone préservés. Retrait des compteurs sans données, du micro,
des photos et des métadonnées vides. Nom long/date/actions des bulles disposés
sans chevauchement ; durée totale affichée seulement si elle est calculable.
Titres de fils issus du texte humain ou d’une date, fuseau configuré respecté.
Le kit produit ne contient plus les helpers ni les HTML des anciennes maquettes.

## Captures actuelles

- [Conversation compacte · 320×568](operational/conversation-320.png)
- [Menu réel · 320×568](operational/menu-320.png)
- [Conversation · 360×780](operational/conversation-360.png)
- [QG](operational/home.png)

Ces captures utilisent des fixtures ; aucun historique privé n’est publié.

## Routes produit

| ID | Écran | Lien |
|---|---|---|
| S001 | Bienvenue | [Ouvrir](https://dev.natio.re/#/S001) |
| S002 | Premier démarrage | [Ouvrir](https://dev.natio.re/#/S002) |
| S003 | Le QG | [Ouvrir](https://dev.natio.re/#/S003) |
| S004 | Recherche globale | [Ouvrir](https://dev.natio.re/#/S004) |
| S006 | Menu du QG | [Ouvrir](https://dev.natio.re/#/S006) |
| S007 | Tous les projets | [Ouvrir](https://dev.natio.re/#/S007) |
| S008 | Nouveau projet | [Ouvrir](https://dev.natio.re/#/S008) |
| S009 | Vue du projet | [Ouvrir](https://dev.natio.re/#/S009) |
| S010 | Objectifs et jalons | [Ouvrir](https://dev.natio.re/#/S010) |
| S011 | Blocages | [Ouvrir](https://dev.natio.re/#/S011) |
| S012 | Réglages du projet | [Ouvrir](https://dev.natio.re/#/S012) |
| S019 | Conversations | [Ouvrir](https://dev.natio.re/#/S019) |
| S021 | Refonte accueil | [Ouvrir](https://dev.natio.re/#/S021) |
| S037 | En cours et en file | [Ouvrir](https://dev.natio.re/#/S037) |
| S039 | Détail d’un run | [Ouvrir](https://dev.natio.re/#/S039) |
| S040 | Outils et journal | [Ouvrir](https://dev.natio.re/#/S040) |
| S055 | Catalogue des modèles | [Ouvrir](https://dev.natio.re/#/S055) |
| S061 | Mes connexions | [Ouvrir](https://dev.natio.re/#/S061) |
| S079 | Profil et horaires | [Ouvrir](https://dev.natio.re/#/S079) |
| S083 | Appareils et sessions | [Ouvrir](https://dev.natio.re/#/S083) |
| S085 | Capacités du moteur | [Ouvrir](https://dev.natio.re/#/S085) |
| S089 | Export et changement | [Ouvrir](https://dev.natio.re/#/S089) |
| S109 | Prompts | [Ouvrir](https://dev.natio.re/#/S109) |
| S110 | Créer un prompt | [Ouvrir](https://dev.natio.re/#/S110) |
| S111 | Modifier un prompt | [Ouvrir](https://dev.natio.re/#/S111) |
| S112 | Insérer un prompt | [Ouvrir](https://dev.natio.re/#/S112) |
| S113 | Prompts actifs | [Ouvrir](https://dev.natio.re/#/S113) |
| S115 | Ajouter du contenu | [Ouvrir](https://dev.natio.re/#/S115) |
| S116 | Réglages de conversation | [Ouvrir](https://dev.natio.re/#/S116) |
| S121 | Choisir le modèle | [Ouvrir](https://dev.natio.re/#/S121) |
| S122 | Conversation vide | [Ouvrir](https://dev.natio.re/#/S122) |
| S125 | Lien expiré | [Ouvrir](https://dev.natio.re/#/S125) |
| S128 | Menu de conversation | [Ouvrir](https://dev.natio.re/#/S128) |

Les anciennes adresses équivalentes redirigent vers le parcours actuel. Les
adresses de fonctionnalités retirées reviennent au QG. Les sources historiques,
PDF et images antérieurs demeurent des références de design, pas une preuve de
disponibilité de ces fonctions.

## Réparation opérationnelle — 27 novembre 2026
Le composeur ouvre un catalogue compact propre au fil, avec recherche, filtres et tris. Les métadonnées des bulles séparent fournisseur, modèle, durée totale et tokens réellement reçus, sur une ligne avec troncature du modèle. Micro distinct de l’icône haut-parleur de lecture ; états écoute/transcription visibles. Menu global accessible aussi depuis la conversation, options du fil dans ses réglages. Le rendu conserve les éléments existants et le focus. Captures réelles du site : `qualification/ui/conversations/live-*.png`. Aucun contrôle de voix ou MCP affiché n’est une maquette ; les limites du pont MCP sont indiquées dans Connexions.

## Continuité et édition contextuelle
Le QG distingue reprise et création. Les lignes de conversation affichent titre et date/modèle. Les réglages du fil, Prompts, projets/éléments et autorisations s’ouvrent dans un dialog commun, avec validation fixe dans le viewport. L’écran Fournisseurs distingue le modèle des nouvelles conversations et les connexions. Le sélecteur propose une ligne fournisseur, recherche et filtres dépliables ; sa hauteur s’adapte au contenu. Captures du site : qualification/ui/continuity/live-*.png.


## Menu et structure commune — 27 novembre

Le bandeau partagé place le logo Nora à gauche et Menu à droite. Le titre et
les actions de la vue restent sur une seconde ligne distincte, sans répéter le
menu. Le menu est un dialog dédié à deux colonnes ; il conserve l’URL, le fil,
le brouillon et le scroll. Huit destinations raccordées, une action explicite
Nouvelle conversation et une déconnexion, sans carte de profil encombrante.
S006 reste un lien de compatibilité qui ouvre cet overlay sur le QG.

`apps/web/layout.css` définit le rythme produit : grille 4/8/12/16/24 px,
gouttières communes au bandeau, titres, contenu et composeur ; titres de carte
plus petits que ceux de la vue ; bordures de sections et actions distinctes.
Les tokens historiques et les logos approuvés sont conservés. Le menu tient
sans scroll à 320×568 en taille normale ; écran très court/zoom : scroll de
la zone centrale, fermeture et déconnexion toujours accessibles.
Contrat : docs/specs/MENU-ET-RYTHME-VISUEL.md.


## Révision FAB et formes — 27 novembre

Ce lot remplace les tuiles et le grand CTA du menu précédent. Menu modal avec
deux colonnes de liens sans cartes, lignes de 48 px alignées et état actif sobre.
Barre basse horizontale QG / Conversations / Projets ; Activité reste secondaire
dans le menu, sous forme de journal sur le QG. Rayons produit : contrôles 4 px,
surfaces 8 px, dialogs et FAB 10 px ; exceptions fonctionnelles pour switches
et indicateurs. Logo et gouttières alignés sur les marges du contenu.

Un FAB par liste : créer un projet, une conversation ou un prompt. Aucun gros
bouton de création dans le menu ni au milieu d’un fil ; le composeur reste libre.
Le stylo à côté du titre ouvre Renommer avec le nom prérempli. La sauvegarde
est serveur, conserve le brouillon et persiste après reload/second navigateur.
Les erreurs conservent le titre saisi ; les réglages ne remplacent plus cet overlay.
Spécification : docs/specs/NAVIGATION-FAB-ET-TITRES.md.
