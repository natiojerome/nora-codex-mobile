# Réglages compacts dans une seule page

## État réel
Réglages assemble un compte, une notice, un formulaire et des liens vers la boîte
Notifications, Ma session et un diagnostic moteur. Ma session n’apporte que
Déconnexion ; Moteur expose version, disponibilité, fournisseur et modèle.
Les préférences de notifications et appareils sont raccordées dans un dialog.

## Plan et contrats
Une page /reglages, trois onglets Général / Notifications / Système, fixes dans
l’en-tête et partageables par ?onglet=. Clavier, retour/rechargement et ancien
contexte de conversation conservés. /reglages/session et /reglages/moteur sont
compatibles et remplacés dans l’historique par le bon onglet, sans page intermédiaire.

Général : adresse du profil, changement de profil en dialog, prénom, taille du
texte et animations ; un formulaire compact et Déconnexion directement accessible.
Préserver le brouillon de ce formulaire entre onglets, l’effacer après sauvegarde
ou changement de compte. Pas de nouvelle confirmation pour la déconnexion existante.

Notifications : réutiliser le contrôleur existant en affichage intégré, sans
copier la logique des permissions, versions, réconciliation ou appareils. Garder
le dialog contextuel depuis la boîte Notifications. Préférences non sauvegardées
conservées entre onglets hors opération en cours ; une sortie pendant chargement
ou activation invalide les retours tardifs. Aucun appel de permission à l’ouverture.

Système : fournisseurs et réglages par défaut (modèle et exécution) en actions
raccordées, diagnostic technique repliable. Réutiliser les dialogs existants pour
connexion et choix. Un seul Actualiser pour les données du moteur. Aucune page
technique à parcourir pour consulter le diagnostic.

## Réception
320/390/768/1440, labels longs, profil réel de qualification et données remplies.
Vérifier onglets, clavier, URL directe, actualisation, vieux liens, sauvegarde et
brouillon, changement de profil, déconnexion/rechargement, isolation et notifications
(permissions explicites, échec, conflit, sauvegarde et retour tardif). Vérifier que
les valeurs par défaut n’altèrent pas un fil existant. Check/build/format/tests,
suites ciblées, auto-revue et publication statique. Aucun modèle réel requis.
