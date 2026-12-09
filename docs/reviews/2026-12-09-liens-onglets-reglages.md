# Auto-revue — liens des sections Réglages

Constat réel : les sections utilisaient des boutons sans href. L’utilisateur ne
voyait donc aucune adresse au survol ; ses clics restaient sans effet dans sa
session, malgré les correctifs précédents. Cette modification porte directement
sur la navigation des sections, sans attribuer son blocage à une cause non observée.

Chaque section est désormais un lien canonique avec contexte de conversation.
Le répartiteur data-action ne le traite plus. Le routeur général respecte son
attribut de navigation native. L’amélioration locale appartient au module Réglages
et annule le clic uniquement après sélection visible ; une exception ou un rendu
absent laisse le navigateur suivre le href, y compris si l’URL a déjà changé.
Les clics modifiés, le bouton milieu et le menu contextuel gardent leur sens natif.

Les tests distinguent réellement les deux chemins : pas de nouvelle requête de
document lors d’une sélection locale ; nouvelle requête lorsque les gestionnaires
de clics sont bloqués, puis lorsque la notification au routeur est supprimée.
Le Ctrl-clic ouvre une page indépendante avec le même contexte. Les href, balises A,
absence de data-action, Entrée/Espace et flèches/Home/End sont contrôlés, ainsi que
les brouillons, sauvegardes, notifications, anciens favoris et déconnexion.

Géométrie conservée aux quatre formats ; capture 320 px relue avec champs remplis
et adresse longue. Les liens ont leurs propres styles équivalents aux boutons.
Aucun changement backend, cookie, permissions, stockage ou identité de conversation.
Le rechargement de secours peut perdre les brouillons non enregistrés uniquement
présents en mémoire ; le parcours local nominal continue de les conserver.

Auto-revue uniquement. Aucun défaut bloquant du diff relevé dans les contrôles
ciblés ; les preuves de publication HTTPS sont conservées séparément des services
simulés. Aucune nouvelle réussite globale de test:ui n’est revendiquée.
