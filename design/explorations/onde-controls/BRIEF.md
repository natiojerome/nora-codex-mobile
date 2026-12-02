# Onde — contrôles et grands catalogues

Proposition visuelle isolée, pas de remplacement du produit avant validation. Données de conversation, modèles, tarifs/quota et projets entièrement illustratives ; aucun appel métier ou LLM.

## Direction

Conserver le dessin et la typographie Space d’Onde, avec les avatars validés. Palette : papier #F2F7F6, surface #FFFFFF, encre #173B40, secondaire #526D70, ligne #DCE5E5, focus ardoise #607186. Accent pétrole pour les actions validantes uniquement, sans contour vert des champs. Rayon8px pour contrôles,14px pour sommet de sheet ; espacement8/12/16/24px.

En-tête fixe compact, indicateur de ressources sur une ligne, détails à la demande. Sheet mobile en bas, dialog centré sur desktop ; corps seul défilant, recherche et confirmation fixes. Les selects deviennent des boutons de choix avec libellé/valeur et une liste de radios native dans un dialog, sans roue iOS difficile à parcourir.

Pagination comme pied de liste séparé avec nombre affiché et bouton neutre. Projet personnel par défaut pour une nouvelle conversation, reprise du dossier courant si ouverture depuis un projet, puis choix facultatif dans une recherche de catalogue ; quelques projets récents et possibilité de parcourir la suite.

## Critique avant réalisation

Éviter une collection de jauges dans le chat et plusieurs panneaux imbriqués. Un seul point d’entrée pour les ressources ; les limites de fonctionnement sont séparées des données observées. Les icônes gardent leur sens : couches contexte, activité quota, horloge réinitialisation, CPU modèle, dossier projet. Contrôles custom fondés sur button/dialog/radio et focus visible au clavier. Le focus reste perceptible, avec soulignement ardoise et fond clair.

La recherche projets et le chargement borné des modèles existent déjà dans le produit. La proposition revoit leur présentation ; récents/favoris éventuels nécessitent une source par profil et ne doivent pas être simulés dans le produit. Ici les récents sont des exemples statiques. Les quotas ne doivent afficher que les fenêtres réellement communiquées, jamais estimer une limite API ou confondre contexte utilisé et quota restant.

## Livrables

index.html, controls.css et controls.js : prototype local interactif, sans framework. Valeurs et choix en mémoire uniquement. Captures via un navigateur dans output/playwright/onde-controls. Le produit, ses routes et ses préférences restent inchangés.

## Intégration proposée après validation

- Réutiliser les données de télémétrie : contexte utilisé et quota restant explicitement distincts, fenêtres dynamiques seulement si communiquées, absence représentée par un tiret et Non communiqué. Les valeurs illustrées ici ne sont pas les quotas du compte.
- Les boutons de choix ouvrent un dialog réutilisable avec groupe de radios, recherche si nécessaire, Escape/Retour et restitution du focus. Ils conserveront les valeurs/formulaires/événements attendus par les contrôleurs existants ; aucune bibliothèque native lourde nécessaire.
- Le pied du catalogue réutilise le chargement borné existant par60. L'état de chargement450ms est simulé dans la proposition ; aucun délai artificiel n'est à ajouter au produit.
- La recherche projets réutilise les requêtes query/cursor existantes. Derniers projets devra désigner des projets réellement récents pour le profil, par exemple selon updatedAt du MCP. Pas de nouveau champ injecté dans les préférences strictes sans contrat versionné.

## Qualification de cette proposition

28 combinaisons vue/format :320×568,390×844,768×900 et1440×900 ; aucune largeur de page ou sheet hors écran. Navigation locale, chargement de60 à120 lignes, recherche parmi220 projets, sélection clavier et restitution du focus vérifiés. Focus et modèle/projet restent des exemples en mémoire, sans sauvegarde métier. Publication isolée /lab/controles,236 fichiers préexistants identiques, aucun service redémarré. Contrôle HTTPS sans requête /ui et maintien de la vue après rechargement. Contrôles de base du dépôt (types/frontières/format/build/96 backend,1 opt-in ignoré) passés ; pas de nouvelle intégration produit revendiquée.

## Validation et intégration produit

Direction validée par Jérôme puis intégration autorisée (« Oui lets go »).
Le prototype isolé ci-dessus garde ses exemples historiques. Le produit réutilise
ses principes avec les données existantes et des gardes de navigation/profil ;
pas de délai simulé, ni de récents inventés. Le choix de projet affiche quelques
résultats réellement renvoyés puis query/cursor. Contrat et preuves :
[spec](../../../docs/specs/CONTROLES-ONDE-INTEGRATION.md),
[auto-revue](../../../docs/reviews/CONTROLES-ONDE-INTEGRATION.md),
qualification/ui/controls-integration.
