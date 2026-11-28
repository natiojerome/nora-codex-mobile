# Aurore — futurisme lumineux et repères fixes
Demande du 28 novembre 2026 : personnages v2 fortement appréciés, style Tempo apprécié.
Explorer des alternatives Nora plus mystiques/vivantes et une interface plus futuriste,
sans thème sombre. Titres, recherche et filtres fixes sur téléphone.

## Direction avant rendu
Blanc polaire #f7fbff, encre #14334b, acier clair #d9e7ef, bleu #2468dd,
cyan #40c9d1 et ambre #ff9d58. Titres géométriques, texte humaniste lisible.
Surfaces nacrées et bords légèrement biseautés ; lumière utilisée pour les
repères actifs, pas comme décoration derrière le texte. Gouttières 16 px,
commandes discrètes, angles courts. Les accents de matière portent le
futurisme ; réduire les ornements pour garder une vraie interface quotidienne.

## Contrat mobile
- Un seul groupe supérieur fixe : identité Nora/menu puis titre et outils contextuels.
- Sur liste : recherche et filtres restent dans ce groupe. Seul le contenu défile.
- Sur conversation : projet, titre du fil et métriques compactes restent visibles.
- Aucun défilement caché dans les filtres principaux ; filtres avancés en overlay.
- Compositeur vocal fixé en bas ; saisie manuelle et pièces jointes conservées.
- Au clavier : garder le champ visible, limiter les outils secondaires en overlay ;
  la réduction de hauteur ne doit pas masquer le titre ou la recherche active.
- Prévoir safe areas, marge de défilement et compensation de hauteur pour ne
  cacher ni premier résultat ni dernier message. Pas de double scroll de page.
- Les hauteurs indiquées dans les prompts sont des cibles de dessin, pas une
  preuve de géométrie réelle à 320 px.

## Identité
Six alternatives du même personnage Nora : Halo, Sylphe, Éclosion, Astrale,
Ondine et Chimère. Ces labels nomment les pistes, pas six nouveaux agents.
Les onze autres personnages demeurent inchangés, sans métier attribué.
Nora seule reçoit les messages et coordonne les délégations. Le portrait
orbital des écrans est provisoire, aucune variante choisie implicitement.

## Livrables et qualification
Images de conception uniquement, générées avec image_gen.imagegen intégré.
Aucun code produit, compte, agent, routine ou connexion modifié.
Les exemples de quotas et de messages ne prouvent aucune intégration.
Une image statique illustre les régions fixes, mais ne teste pas leur comportement.
Avant implémentation : qualifier 320/360/390 px, clavier, safe areas, focus,
contraste, textes longs, performance et états vides/chargement/erreur.

Voir [dossier visuel](INDEX.md) et [prompts](prompts.json).

## Auto-relecture des images livrées
Six silhouettes et noms de pistes distincts ; onze personnages conservés.
Huit vues Aurore : quatre quotidiennes, modèles, skills, menu overlay, voix.
Corrections : scopes globaux/fil, copier et envoyer, icône CPU, menu Projets et
Personnages séparés, bouton stop pendant l’écoute. Aucun test navigateur réalisé.
La planche personnages contient des descriptions longues : exports individuels
plus sobres à prévoir après choix, sans cette densité dans l’application.
