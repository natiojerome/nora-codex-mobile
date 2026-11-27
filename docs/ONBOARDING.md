# Onboarding du compte Nora

Lot du 27 novembre 2026 : création ou connexion à un compte sur
[mcps.natio.re](https://mcps.natio.re), avec le parcours par code utilisé par Heart.
Le nouveau harness utilise le client distinct `nora` ; Heart garde `nora-heart`.
Une installation Nora appartient à un seul compte. Plusieurs installations peuvent
utiliser le même serveur MCP ; ce lot ne transforme pas Nora en serveur multi-utilisateur.

## Parcours

1. Le propriétaire ouvre le lien privé d’installation initial. Il réserve le droit
   de rattacher cette machine ; il ne remplace plus la connexion au compte.
2. Nora propose **Créer un compte** ou **J’ai déjà un compte**. Après rattachement,
   seule la connexion au compte propriétaire est proposée.
3. Nora demande une autorisation au portail, affiche le code et le bouton pour
   continuer sur mcps.natio.re. L’inscription ajoute `screen_hint=signup`.
4. Email, mot de passe et consentement restent sur le portail. L’inscription reste
   réservée aux adresses autorisées par son propriétaire.
5. Nora attend côté serveur, au minimum cinq secondes entre les polls. Le refus,
   l’expiration, le ralentissement et un autre compte sont traités explicitement.
6. Au premier rattachement, le bootstrap délivre les accès Mémoire, Projets et
   Coffre pour cet UUID d’installation. Identité et URLs de services sont vérifiées
   avant stockage privé et ouverture de la session locale.
7. Une reconnexion vérifie l’identité du compte sans rappeler le bootstrap :
   aucune rotation de clés MCP. La page de confirmation ouvre ensuite le QG.

Le code dure dix minutes. Un rechargement conserve le handle local du parcours ;
un redémarrage de la passerelle oblige à recommencer un parcours en attente.
Le compte, l’UUID et les accès déjà enregistrés survivent au redémarrage.
Les erreurs d’issue inconnue ne rejouent pas automatiquement le bootstrap.

## Contrats et responsabilités

- `server/contracts/account.ts` : port indépendant du portail et du harness.
- `server/modules/accounts/device-account.ts` : adaptateur du device flow,
  état privé atomique et rattachement exclusif du propriétaire.
- `server/app/web.ts` : assemblage de l’adaptateur dans la passerelle.
- `server/interfaces/http/browser.ts` : session locale et protection HTTP.
- `apps/web/src/account.ts` : présentation et attente, sans credentials MCP.

Endpoints de la passerelle : GET/POST `/ui/session`, POST `/ui/account/start`
avec intent login/register, POST `/ui/account/poll` avec un handle local, POST `/ui/account/cancel` et POST `/ui/logout`. Annuler ou se déconnecter
invalide le parcours côté passerelle. Les POST exigent l’origine exacte. Le handle doit être
accompagné du cookie de parcours HttpOnly ; il ne suffit pas à ouvrir une session.
Le device_code et le bearer du portail ne sont jamais renvoyés au navigateur.

Le portail expose `/oauth/device_authorization` et `/oauth/token` selon le device
flow RFC 8628, avec une identité de compte dans sa réponse. Son endpoint historique
`/api/heart/bootstrap` est partagé : le nom du chemin ne change pas le client.
La migration additive 011 du dépôt nora-mcps lie les grants au client explicite.
Les échanges croisés Nora/Heart sont refusés ; les appels existants Heart restent
compatibles. Cette extension de bootstrap n’est pas un contrat OAuth générique.

## Données et sécurité

État dans `/var/lib/nora/web/account/installation.json` : version, UUID stable,
autorité, identité et accès MCP. Dossier 0700, fichier 0600, propriétaire nora-web,
écriture temporaire exclusive, fsync, renommage atomique et refus des symlinks.
Le worker, les modèles et le JS public ne reçoivent pas ces credentials.

Les sessions locales durent sept jours, Secure/HttpOnly/SameSite=Strict, et portent
l’UUID du compte. Un ancien cookie d’accès privé peut préparer le premier
rattachement ; il ne peut plus lire les missions. Après rattachement, seuls les
cookies liés au propriétaire accèdent à l’API. La déconnexion efface les deux
cookies et les données privées chargées dans l’interface.

Un compte différent est refusé même après un consentement valable sur le portail.
Changer le propriétaire requiert une opération administrative distincte, non
exposée par ce lot. Aucune migration implicite de données Heart ou MCP.
Les missions locales existantes restent celles de cette installation et deviennent
accessibles à son propriétaire après connexion. Les sessions locales ne consultent
pas le portail à chaque requête : une désactivation distante n’est donc pas une
révocation immédiate de leur cookie.

## Qualification et limites

- 16 tests backend/auth/MCP passent ; le cas SQL ignoré hors configuration est
  exécuté séparément : 10 contrôles PostgreSQL/HTTP passent sur base jetable.
- Portail : 121 contrôles HTTP/SQL, deux comptes synthétiques et compatibilité Heart.
- Navigateur : inscription, connexion existante, attente après reload, refus,
  expiration, mauvais propriétaire, confirmation et QG ; 320×568 et 360×648.
- Les 128 routes design et les 128 routes normales restent qualifiées avec fixtures.
- Essai HTTPS séparé : portail réel et autorisation en attente, sans créer de compte,
  délivrer de clé ou appeler un LLM. Le rattachement réel du propriétaire demande
  son consentement dans le portail ; il n’est pas effectué par les tests.

Preuves : `qualification/native/onboarding-portal.json`,
`qualification/ui/onboarding/browser.json`, `qualification/ui/station/live.json` et `qualification/native/onboarding-deployment.json`.
Le portail correspond au commit 057abe9 de son dépôt séparé.
Captures : [parcours compact](../design/station-claire/web/onboarding/README.md).

Les accès MCP sont **enregistrés**, pas encore utilisés par les agents. Ce lot
n’importe pas les projets ou conversations et ne synchronise pas les Prompts.
Les identifiants de fournisseurs LLM et la voix restent des étapes distinctes.
Aucun crédit LLM n’est consommé par cette qualification.

## Déploiement

Construire sous l’utilisateur du code. Sous root, `deploy/ubuntu/deploy-gateway.py`
copie une release de la passerelle, remplace son lien atomiquement et redémarre
uniquement nora-web. Échec de santé : retour à la release précédente. API, worker,
missions, sessions et état du compte sont conservés. Le déploiement statique
`deploy/ubuntu/deploy-web.py` conserve également l’ancienne release ; son manifeste
inclut désormais les SHA-256 de tous les modules JS/CSS. Une réinstallation native
avance aussi le lien web-current, évitant de conserver une passerelle épinglée.

Le portail a reçu une sauvegarde chiffrée préalable avec copie hors machine et
SHA-256 concordants. Ses services MCP et le runtime Heart ne sont pas redéployés.
