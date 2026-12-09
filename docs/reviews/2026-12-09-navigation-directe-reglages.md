# Auto-revue — navigation directe des sections Réglages

Le problème signalé après les liens réels est un rechargement qui retourne à
Général. Sa cause précise dans le navigateur de l’utilisateur n’est pas observée.
Le diff remplace les deux dépendances fragiles du parcours : l’identité de section
en query string et le relais Window nora-routechange.

Les chemins des trois sections sont centralisés dans route-paths. Les nouvelles
URLs identifient la section sans query string et prévalent sur une ancienne query
contradictoire. La base /reglages continue d’accepter les anciennes queries onglet,
ensuite canonisées sans requête de document. Les anciens chemins Session/Moteur
et hashes restent compatibles. Il n’y a pas de nouvelle page ni entrée de menu :
tous ces chemins rendent S079.

main raccorde explicitement le contrôleur de navigation avant le premier affichage.
Le module Réglages l’appelle directement après la mise à jour de l’URL. Le rendu
immédiat et les lecteurs des sections restent ceux du contrôleur existant. Les liens
et le secours natif restent utilisables si ce contrôleur manque ou n’affiche rien.
Le secours recharge alors le bon chemin, pas la page générale sans son paramètre.

La régression neutralise le relais Window en le faisant échouer : le clic local
fonctionne sans nouvelle requête de document. Les trois chemins sont ouverts à froid
et rechargés deux fois chacun ; anciennes queries/hashes et conflit chemin/query
sont testés. Un contrôleur inactif déclenche réellement le secours natif vers la
section, le Ctrl-clic conserve la conversation et les brouillons locaux restent
vérifiés. Les autres contrôles Réglages/notifications sont conservés.

Relu : aucune nouvelle mutation, dépendance, règle d’authentification ou persistance.
La limite connue des brouillons seulement en mémoire lors d’un secours natif reste
explicite dans le contrat. Capture Notifications 320 px relue : section correcte,
formulaire rempli, géométrie conservée. Auto-revue uniquement ; aucune revue
indépendante ni réussite globale de test:ui revendiquée.

Publication HTTPS vérifiée : 18 clics sans recharge, 12 rechargements gardant la
section, entrées froides des trois chemins et ancien format query compatible,
souris et toucher, sans écriture utilisateur ni génération. Assets conformes au
build. Aucun défaut bloquant du diff relevé dans les contrôles exécutés.
