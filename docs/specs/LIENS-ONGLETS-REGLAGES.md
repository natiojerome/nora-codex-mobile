# Liens des sections Réglages

## État et périmètre
Les sections utilisent des boutons data-action, sans href. L’utilisateur confirme
sur Chrome/Edge desktop qu’aucun clic ne change l’URL, même après renouvellement
des fichiers. L’absence d’adresse au survol est réelle ; la cause du clic bloqué
n’a pas été observée dans sa session. Remplacer ces boutons par de vrais liens.

## Contrat et plan d’action
Chaque section possède un href canonique avec onglet et conversation. Le navigateur
peut afficher, copier et ouvrir ce lien dans un nouvel onglet. Aucun data-action
ne détourne son comportement. Le routeur général laisse ces liens au navigateur.
Une amélioration locale peut sélectionner immédiatement la section et conserver
les brouillons ; elle annule la navigation native seulement après sélection visible.
Si elle échoue ou n’est pas exécutée, le lien charge le document cible normalement.

Conserver géométrie mobile/desktop et rôles tablist/tab/tabpanel, flèches/Home/End,
Entrée et Espace. Les lectures échouées restent dans leur section. Un échec de
l’amélioration locale utilise le lien réel ; pas de suppression du stockage.

## Réception
Vérifier les href des trois liens, le contexte de conversation et l’ouverture dans
un nouvel onglet. Prouver une navigation de document en empêchant les gestionnaires
JavaScript de traiter le clic sans empêcher son comportement navigateur. Vérifier
séparément la sélection locale sans recharge et la conservation des brouillons.
Rejouer les suites Réglages/notifications et les contrôles du dépôt, puis tester le
site HTTPS avec souris et toucher et mutations API bloquées. Relire le diff et
publier les preuves en distinguant la simulation de la session utilisateur.

Le rechargement de secours ne garantit pas les brouillons non enregistrés qui
n’existent qu’en mémoire. Leur conservation est vérifiée sur le parcours local
nominal ; aucun stockage supplémentaire n’est introduit pour ce secours.
