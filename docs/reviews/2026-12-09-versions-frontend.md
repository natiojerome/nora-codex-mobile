# Auto-revue — renouvellement du frontend

Le symptôme signalé est un clic sans aucun changement d’URL sur Chrome/Edge
ordinateur. Les lectures réseau ne peuvent pas expliquer à elles seules ce cas.
La navigation normale a été vérifiée sur le domaine HTTPS avec session native,
Chrome et Firefox desktop, puis un toucher Chromium. Le navigateur privé de
l’utilisateur n’a pas été inspecté ; sa cause précise reste non confirmée.

La régression sert volontairement un entrypoint dépourvu du gestionnaire settings-tab
avec les vues récentes : onglets visibles, clic sans effet, URL identique. Après
recharge de l’HTML versionné, ce fichier n’est plus sollicité et les trois onglets
fonctionnent. Ce test représente un ancien module ; il ne prétend pas prouver un
cache défectueux dans la session de Jérôme.

La construction attribue une empreinte commune à l’entrée, au graphe ESM, aux CSS
et aux imports différés. es-module-lexer est une dépendance de construction épinglée,
sans ajout au bundle navigateur ; les exemples de code dans les chaînes ne sont
pas modifiés. Le worker PDF reprend la version du module lecteur. Le service worker
reste à son URL stable pour son cycle normal de mise à jour. Pas de purge du stockage,
ni changement d’API, de cookie, de session ou de configuration utilisateur.

Les tests de construction vérifient déterminisme, changement de dépendance,
exécution des imports statiques/réexports/différés et préservation des exemples.
La suite Réglages vérifie aussi la version unique des modules chargés. L’attente
avant recharge après sauvegarde observe désormais l’accusé de réception utilisateur,
pour ne pas interrompre artificiellement une réponse en cours dans le service simulé.
Les assertions PDF inspectent le pathname indépendamment du paramètre de version.

Limite : les URLs avec paramètre évitent la réutilisation d’anciennes ressources
au prochain chargement ; ce mécanisme ne conserve pas une release ancienne pour
une page restant ouverte pendant un déploiement. L’empreinte n’est pas une garantie
d’intégrité cryptographique appliquée par le serveur.

Auto-revue uniquement, aucune revue indépendante revendiquée.

Les injections internes des tests dérivent maintenant leurs URLs du script d’entrée
versionné : importer une autre identité recréait légitimement un second état ESM.
Le test de reprise utilisait encore une ancienne PJ sans état prêt ; sa donnée
synthétique a été alignée sur le contrat actuel avant de vérifier l’envoi différé.
Ces adaptations ne modifient pas le comportement métier du produit.
Captures Réglages 320 px relues avec nom et adresse longs : onglets accessibles,
formulaire et actions contenus dans l’écran.

Contrôles ciblés et publication HTTPS passants. La campagne UI complète a été
interrompue sur remote-data : son attente d’un ancien titre échoue aussi sur la
release précédente servie isolément. Il ne s’agit pas d’une réussite globale des
suites ; ce constat antérieur est conservé dans verification.json. Aucun défaut
bloquant propre au diff n’a été relevé. Les assets publiés et les sélections ont été
contrôlés sur le domaine réel avec mutations bloquées, puis credential révoqué.
