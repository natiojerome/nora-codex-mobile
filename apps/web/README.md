# Frontend Nora — Station claire

TypeScript/DOM, sans framework runtime. Les 128 vues du catalogue de design sont accessibles par hash, par exemple `/#/S021` et `/#/catalogue`. Ajouter `?design=1` au hash ouvre la maquette avec un badge explicite et sans action backend.

- `build.mjs` produit le catalogue depuis design/station-claire, copie le kit commun, externalise les styles inline et génère coverage.json.
- `main.ts` assure le cycle de rendu et les événements délégués ; `router.ts` gère la navigation et les paramètres.
- `pages.ts` et `components.ts` produisent les vues avec données disponibles ; `preview.ts` produit et relie les aperçus marqués.
- `actions.ts` gère API, envoi idempotent, fichiers, copie et actions locales ; `store.ts` valide/persiste les Prompts, préférences, titres et archives sur l’appareil.
- `api.ts` parle uniquement à la passerelle cookie /ui. Aucun secret de fournisseur ni jeton serveur n’est compilé dans le frontend.

Après un résultat réseau inconnu, le payload et la clé d’idempotence restent en sessionStorage et le nouvel envoi vérifie la même demande. Un changement de brouillon ne remplace pas silencieusement la demande à vérifier. Aucun rejeu automatique d’une mission à réconcilier. Les Prompts actifs et pièces jointes sont explicitement inclus dans le message, sans étendre les droits lecture seule imposés par le serveur.

Les données locales restent sur cet appareil, ne sont pas une sauvegarde MCP et sont masquées dans les vues privées après déconnexion. Les vues serveur affichent uniquement les données réellement reçues ; métriques absentes et services non raccordés sont signalés.

Vérification : npm run check, npm run format:check, npm run build, npm test, npm run test:ui (navigateur installé). Qualification déployée sans mission : node tests/e2e/station-live.mjs, lien QA éventuel sur stdin. Le fichier de lien ne doit jamais entrer dans Git.

Déploiement : construire sous le propriétaire du code, puis exécuter deploy/ubuntu/deploy-web.py sous root. Ce script remplace atomiquement le lien statique et conserve l’ancienne release sans redémarrer les services.

Onboarding : `src/account.ts` présente les formulaires du compte MCP directement
dans Nora. Le mot de passe est transmis pour cette requête, sans stockage local. Le serveur détient les
credentials ; les missions sont bloquées avant connexion au propriétaire.
Tests : `node tests/e2e/onboarding.mjs` (fixtures, sans compte réel) ; le test
HTTPS vérifie un refus de connexion fictive sur le portail réel sans créer de compte ni clé.

## Aurore v2

Le thème produit est désormais aurore.css, chargé après les styles communs.
Avatars dans assets/avatars.png via src/avatars.ts ; Nora Synthétique est la
référence. Galerie visuelle S150, pas de lancement d’agents. Navigation mobile
par overlay ; en-têtes fixes et contenu seul défilant. Contrat et revue :
docs/specs/IMPLEMENTATION-AURORE.md et docs/reviews/REVUE-AURORE.md à la racine.
