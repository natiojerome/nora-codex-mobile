# Conventions de l’interface Nora

Contraintes exprimées par Jérôme, complétées les27et28novembre2026. L’apparence
active est Onde (IMPLEMENTATION-ONDE.md et URLS-ET-DESKTOP.md) ; les mentions datées
Station claire plus bas sont historiques. Les règles de cohérence, métadonnées et
absence de données inventées restent applicables. Le plan fonctionnel actif est
[PLAN-INTEGRATION.md](PLAN-INTEGRATION.md), indépendamment des anciennes planches.

## Vocabulaire et icônes

Le libellé de la fonction est **Prompts**, identique dans le composeur, les réglages, le menu et la bibliothèque. Ne pas alterner avec Instructions personnalisées. La bibliothèque peut distinguer les prompts À insérer et Pour la conversation sans changer le nom de la fonction. Insérer remplit le brouillon, sans envoi automatique.

Les icônes conservent une seule signification : processeur = modèle, puzzle = skills, document = prompts, clé = outils, bouclier = autorisations, curseurs = réglages, plus/trombone = ajouts de contenu, micro = voix, doubles feuilles = copier, flèche circulaire = relancer, horloge = reset. Les mêmes composants et icônes seront réutilisés sur tous les écrans. Les boutons iconiques ont un nom accessible, une aide au toucher/clavier et une cible tactile confortable, même si le dessin est petit.

## En-tête commun

Le logo Nora reste présent dans le même en-tête sur tous les écrans, y compris la conversation et les écrans de réglages. Jérôme apprécie le logo à orbite, le drone comme avatar Nora et le dessin de cet en-tête : conserver ces éléments de la piste Station claire. La navigation et le titre suivent une structure commune. Dans la conversation, son titre est prioritaire ; le projet n’apparaît qu’une fois, en sous-titre. Nouvelle discussion est une action d’en-tête.

## Indicateurs compacts

Contexte, quota et prochain reset tiennent dans une seule rangée secondaire de trois petits compteurs intégrés (label et valeur), avec séparateurs fins et détails au toucher. Le nouveau dessin remplace la simple capsule de texte initiale. Éviter un tableau de bord permanent à plusieurs rangées. Le quota résumé doit avoir une source et une fenêtre identifiables dans le détail, ainsi que les autres limites réelles communiquées (générales et propres au modèle). Ne pas additionner des pourcentages de fenêtres différentes.

Le détail conserve contexte en tokens/limite, toutes les fenêtres réellement disponibles, échéances complètes dans le fuseau utilisateur et fraîcheur des données. Les fenêtres 5 h et 7 j ne sont jamais supposées disponibles. Une donnée absente est marquée non communiquée, sans métrique inventée.

## Bulles : en-tête, corps et footer

La demande suivante de Jérôme remplace la disposition initiale des métadonnées dans le footer :

- En-tête de la bulle : nom à gauche (Nora ou nom utilisateur), date et heure vers la droite, Relancer uniquement sur les messages utilisateur, puis Copier sur les deux auteurs. Interprétation retenue du placement : identité à gauche, informations et actions à droite.
- Corps : message et éventuelles pièces jointes.
- Footer : fournisseur | modèle effectif | durée de réponse | tokens utilisés. Une seule ligne compacte, champs séparés finement, sans date ni boutons d’action répétés.

Les glyphes d’action restent petits mais leurs cibles tactiles et noms accessibles sont conservés. Prévoir les longs noms/modèles et les écrans étroits : valeurs raccourcies sans ambiguïté avec libellé complet au toucher, sans agrandir inutilement les bulles.

Afficher le fournisseur qui a réellement servi la requête et le modèle effectif, pas uniquement la sélection Automatique ni un modèle de secours supposé. Le détail peut préciser entrée/sortie/cache, attente/exécution, modèle routé et sous-agents selon les données disponibles. La durée du message utilisateur est non applicable (tiret). Ses tokens ne sont affichés que s’ils sont connus et correctement définis ; le nombre de tokens du message n’est pas le nombre total du contexte envoyé. Une métrique inconnue reste non communiquée.

Conserver la date complète et le fuseau dans l’aide détaillée. Relancer conserve l’historique et la traçabilité ; une action externe d’issue inconnue doit être réconciliée avant répétition. Les règles de validation restent applicables.

## Réalisation et vérification

Les données visibles doivent provenir du moteur ou du fournisseur ; une image contenant des exemples n’autorise pas leur fabrication dans l’application. Vérifier sur petit téléphone la densité, les labels, les cibles tactiles, les longs titres, les footers et le clavier. Les arrière-plans partiellement masqués des maquettes de panneaux ne remplacent pas le composant de conversation défini ci-dessus.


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

## Outils, skills et connexions MCP

Trois destinations reliées, avec les mêmes libellés sur mobile et desktop. Terminal identifie les outils locaux, puzzle les skills, prise les connexions MCP, processeur les fournisseurs/modèles. Les outils annoncés par un MCP sont distingués des lectures effectivement exposées à Nora ; les annotations ne sont pas des autorisations. Les skills natifs et les méthodes des spécialistes sont regroupés séparément. Détails en overlay ; recherche/filtres dans l’en-tête fixe.

## Identité et onboarding — 3 décembre 2026

Le nom de l’assistante et son portrait dépendent du profil authentifié : Nora/original par défaut, quatre portraits disponibles. Ils sont choisis dans Identité et modifiables dans Réglages. Le nom humain et le nom du profil de personnalité restent distincts. Marque du logiciel, compte MCP, identifiants techniques et textes utilisateur ne sont jamais renommés implicitement.

Compte → Fournisseur → Modèle → Identité : une seule progression nommée dans le bloc d’en-tête fixe. Connexion et création de compte partagent la première étape ; la connexion fournisseur n’en ajoute pas une. Pas de nouvel onboarding imposé aux profils déjà configurés. Les explications longues restent accessibles dans des détails repliables.

La validation principale des formulaires d’onboarding est dans un vrai footer, séparé du contenu défilant et associé au formulaire via form. Aucun champ recouvert. Même largeur de formulaire sur desktop ; avatars limités à 360 px. Alignements et libellés vérifiés à 320 px ; noms longs ellipsés dans l’en-tête, textes d’action accessibles conservés.

[Spec](specs/ONBOARDING-IDENTITE.md), [auto-revue](reviews/ONBOARDING-IDENTITE.md).

## Catalogue des agents
Recherche et filtre dans l’entête fixe. Ajout via FAB ; fiche en overlay à quatre onglets, actions fixes, conflits présentés avec le profil courant. Portraits transparents, fonds en CSS ; classes de coordination distinctes des spécialistes. Le catalogue ne présente pas un portrait disponible comme un agent déjà actif.

## En-tête et destinations partagées
Boutons40×40px dans des colonnes de même largeur, rayon8px, grille distincte selon le shell desktop ou l’onboarding autonome ; titre et auteur alignés. navigation-groups.ts est la source commune mobile/desktop. Mémoire et Personnalité sont accessibles. Les liens de menu conservent uniquement la conversation explicite de la route courante. Sur écran court, réduire les espacements avant la taille du texte ou des cibles. Six portraits en grille3×2 ; fonds transparents et WebP, PNG maîtres hors bundle public.


## Fiches agents — 4 décembre

Même carte et même en-tête de profil pour le principal et les spécialistes. La fiche présente avant d’éditer : portrait, nom, rôle, puis Personnalité, Outils/Skills et Exécution. Modifier ouvre les formulaires en overlay ; les guides détaillés restent avancés. L’identité de Nora appartient à sa fiche, le compte humain et l’affichage aux Réglages. Chaque sous-éditeur du principal propose Revenir au profil ; Fermer ou Escape revient aussi à la fiche. Retour navigateur ferme la fiche sans changer de compte ou de conversation.


## Barres de filtres et Actualiser — 9 décembre 2026

Les pages disposant d’une action Actualiser utilisent `pageRefresh` et le slot
d’actions commun de l’en-tête, avant Notifications : icône 40 px, forme et position
identiques, nom accessible et titre contextuels. Une seule action de page,
indépendante de la longueur des résultats et des mises à jour locales de liste.
Les actions propres aux dialogs gardent leur portée et leur emplacement.

En desktop (≥1100 px), les contrôles visibles des filtres ont une hauteur commune
36 px, y compris les boutons des selects. Le label natif reste accessible ; les
libellés peuvent être masqués visuellement. Les filtres de Conversations utilisent
les mêmes segments et états aria-pressed que les autres listes. Les actions
collectives telles que Tout marquer comme lu sont dans la barre des filtres,
pas entre les résultats ; nom accessible conservé quand leur texte est masqué
sur petit écran. Contrat : specs/BARRES-FILTRES-ACTIONS-COMMUNES.md.


## Listes actualisables et sobriété — 9 décembre 2026

Toute page de liste métier, même vide, dispose d’Actualiser dans le slot commun,
raccordé à sa vraie source. Cela inclut Agents, Prompts, Conversations, Activité,
Recherche, Journal, Fournisseurs et les demandes récentes de l’accueil. Les
formulaires, liens de navigation et sélecteurs ne justifient pas un faux bouton.
Les dialogs et l’explorateur gardent leurs actions contextuelles.

Un rafraîchissement ne rejoue pas une écriture en attente et ne lance pas un
modèle. Préserver la recherche, la sélection, la conversation et le brouillon.
Les nouveaux lecteurs partagent `refreshPage` : état occupé, dédoublonnage et
retour d’erreur liés au profil et à l’URL, effacés en quittant la vue. Les éléments
chargés restent visibles après un échec. Les contrôleurs existants gardent leurs
gardes et erreurs locales.

Supprimer les notices permanentes de stockage ou de succès et les titres ou
descriptions qui répètent l’en-tête. Garder les vrais titres d’items, sous-sections
distinctes, états vides, chargements, attentes, erreurs et informations nécessaires
à une décision. Corriger explicitement les vues, sans heuristique supprimant le
contenu utilisateur. Contrat : specs/LISTES-ACTUALISABLES-ET-TEXTES-UTILES.md.


## Réglages regroupés — 9 décembre 2026

Les réglages courants restent sur /reglages : Général, Notifications, Système.
Les onglets sont dans l’en-tête fixe et l’URL (?onglet=), sans empiler les onglets
dans l’historique ; Retour quitte la page. Les formulaires compacts ne répètent
pas leur en-tête. Déconnexion est un bouton direct de Général ; le diagnostic
technique est replié dans Système. Les anciennes URLs restent compatibles.
Réutiliser les contrôleurs existants pour notifications, fournisseurs, modèle et
exécution. Une valeur par défaut doit être distincte du réglage d’un fil existant.
