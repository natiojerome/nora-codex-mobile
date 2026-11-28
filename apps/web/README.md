# Frontend Nora — Onde

TypeScript/DOM, sans framework runtime. Le produit possède 36 routes réelles définies
par src/catalog.ts ; les anciens catalogues de maquettes ne sont jamais des fallbacks.
Onde est validé le 28 novembre 2026. Référence : design/explorations/onde.

## Structure

- src/chrome.ts : bloc d’entête commun, identité, titre compact, sous-titre et outils fixes.
- onde.css : unique feuille de style active ; Space auto-hébergée et tokens Onde.
  Les anciens skins restent en source pour l’historique, sans être chargés.
- src/components.ts : frames, bulles et composeur commun.
- src/composer.ts : autogrow 48–160 px et prompts rapides, sans réseau à la saisie.
- src/navigation.ts : menu natif en overlay, groupé et compact, focus conservé.
- src/router.ts et route-paths.ts : URLs lisibles et History API, anciens liens compatibles.
- src/desktop.ts et desktop.css : sidebar permanente et contexte réel du fil sur grand écran.
- src/pages.ts : vues disponibles et overlays des prompts, pièces jointes et options du fil.
- src/actions.ts, conversations.ts : messages idempotents, identité de fil, fichiers,
  reprise et renommage ; modèles du fil distincts du défaut des nouveaux fils.
- src/account.ts, engine-setup.ts : compte MCP et fournisseur configurés directement dans Nora.
- src/remote-data.ts : projets, objectifs, fils par projet et connexions MCP via la passerelle.
- src/personas.ts : profil par portée, préférences héritées, overlay CAS et export Markdown.
- src/skills.ts : catalogue natif, filtres locaux et activation persistante via le broker.
- src/skills-editor.ts : overlays de création/import, aperçu et installation idempotente,
  portée projet/installation, reprise d’une réponse incertaine avec le même identifiant.
- src/voice.ts : dictée locale/navigateur selon disponibilité et lecture des réponses.

Le navigateur appelle seulement /ui avec un cookie privé. Les clés ne sont pas compilées
ni persistées côté client. Prompts et préférences locaux ne sont pas une sauvegarde MCP.
Les messages gardent leur clé d’idempotence si l’issue réseau est inconnue.

## Composeur

Textarea seul sur toute la largeur et outils séparés : modèle, prompts, pièce jointe,
voix, envoi. Les prompts rapides filtrent les portées et ajoutent au brouillon sans envoi,
sans navigation ni création de fil, y compris depuis le composeur global.
L’autogrow est resynchronisé après saisie, dictée, restauration et patch du DOM.
Les pièces jointes utilisent un dialog visible au-dessus de la conversation.
Les métriques de contexte/quotas non fournies par le backend ne sont pas inventées.

## Qualification

npm run check, npm run format:check, npm run build, npm test.
Puis tests/e2e/onde.mjs et les suites continuity, conversations, onboarding,
engine-setup, remote-data (Playwright installé). Rapports et captures :
qualification/ui/onde-product ; le lab conserve ses preuves distinctes.

Déployer avec deploy/ubuntu/deploy-web.py sous root après build sous nora.
Déploiement atomique, ancienne release et labs conservés, aucun service redémarré.
Le test HTTPS onde-live.mjs --read-only reçoit par stdin une session QA de dix minutes,
émise par l’opérateur sous le compte nora-web, bloque les mutations dans la page et
révoque sa propre session à la fin. Aucun token ne doit entrer dans les logs ou Git. L’opérateur exécute
`python3 scripts/qualify-ui-readonly.py` sous root : le jeton passe directement
du processus nora-web au navigateur nora par un pipe, sans fichier intermédiaire.

## Raccordements suivants

Agents exécutables, skills et personnalités, tâches et flows, mémoire/fichiers complets,
indicateurs du moteur : ce lot conserve les intégrations actuelles sans les simuler.
Contrat : docs/specs/IMPLEMENTATION-ONDE.md à la racine.

## Adresses et desktop

Pages : /, /projets, /conversations, /prompts, /agents, /runs, /connexions,
/reglages et /reglages/fournisseurs. Une conversation conserve son UUID dans
/conversations/:id ; un projet dans /projets/:id. Les overlays ont leur chemin
et gardent le contexte. Les anciens #/Sxxx sont remplacés à l’ouverture.
Retour/avance et navigation interne ne rechargent pas le document.

Dès1100px, la sidebar reste affichée ; dès1440px, le contexte du fil est visible
à droite. Les listes de projets exploitent deux/trois colonnes. Le mobile conserve
son menu overlay. Le serveur doit utiliser le fallback sélectif du template Caddy.
Voir docs/specs/URLS-ET-DESKTOP.md et tests/e2e/desktop-routing.mjs.
