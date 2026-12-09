# Navigation directe et URLs des sections Réglages

## Constat
Les liens sont maintenant cliquables mais l’utilisateur constate un rechargement
qui retourne à Général. Les corrections précédentes ont conservé une identité de
section en query string et un relais window nora-routechange. Les sessions neuves
passent, sans preuve de la cause précise dans sa session.

## Contrat et action
- Une section possède un chemin : Général /reglages, Notifications
  /reglages/notifications, Système /reglages/systeme. Ce sont trois sections de
  S079, sans nouvelles entrées de menu ni nouvelles pages de configuration.
- Le parseur privilégie le chemin. Les anciens paramètres onglet et favoris
  historiques sont acceptés puis normalisés sans requête de document.
- Le clic normal appelle directement un contrôleur de navigation enregistré par
  main ; aucun événement Window ne relaie cette sélection. La section est rendue
  avant ses lectures et les brouillons restent conservés dans le même document.
- Les vrais href et l’ouverture native restent disponibles si le contrôleur n’est
  pas raccordé ou s’il échoue. Une recharge froide utilise toujours le chemin pour
  choisir la section. Le secours natif conserve sa limite sur les brouillons non
  enregistrés uniquement en mémoire ; aucune persistance supplémentaire.

## Réception
Boucles de clics sans recharge, clavier, Ctrl-clic, contexte de conversation et
brouillons ; test avec nora-routechange neutralisé ; secours sans gestionnaires et
sans contrôleur ; ouverture froide et rechargement répété de chaque chemin ;
chemins avec et sans query string et compatibilité des anciens onglet/hash/liens.
Rejouer les suites Réglages, notifications et navigation desktop et les contrôles
du dépôt. Vérifier le domaine HTTPS en sessions neuves et persistantes avec
mutations bloquées. Relire le diff et documenter les preuves et limites.
