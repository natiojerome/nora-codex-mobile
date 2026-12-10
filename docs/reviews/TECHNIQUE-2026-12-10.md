# Revue technique de Nora et du serveur MCP — 10 décembre 2026

Suite ultérieure : [correctifs et qualifications complémentaires](SUITES-TECHNIQUES-2026-12-10.md). Les constats ci-dessous décrivent la première revue.

## Cadre

Auto-revue de code, debug, logique de reprise, sécurité des accès, dépendances,
factorisation ciblée et tests. Références de départ : application `4e2750e`,
serveur MCP `223f70f`. Le périmètre est spécifié dans
[REVUE-TECHNIQUE-2026-12-10](../specs/REVUE-TECHNIQUE-2026-12-10.md).
La [revue design/UX](DESIGN-UX-2026-12-10.md) est distincte et ne livre aucune
modification visuelle.

Aucun installateur exécuté, aucune CI GitHub ajoutée, aucun appel de modèle réel,
aucun paiement, envoi d’e-mail ou transaction de wallet. Tests synthétiques ; bases
PostgreSQL et OpenBao de qualification temporaires et isolés des données existantes.
Les résultats ci-dessous ne constituent pas une qualification universelle de tous
les fournisseurs externes ni une revue indépendante.

## Défauts corrigés

| Référence | Gravité | Avant | Correction et preuve |
| --- | --- | --- | --- |
| T01 | Moyenne | Le budget des valeurs privées temporaires était contrôlé à la création, mais une édition pouvait le dépasser. Le calcul reparcourait aussi toutes les valeurs. | Comptabilisation incrémentale des octets JSON UTF-8 ; même admission atomique à la création et à l’édition ; restitution du budget après suppression/expiration. Régression reproduite avant correction, puis test des éditions refusées sans perte de version/valeur et admissions concurrentes. |
| T02 | Moyenne | Une requête de conversations actives encore en vol pouvait remplir la liste après passage aux archives ; son curseur pouvait aussi changer de filtre. | Identité de liste incluant propriétaire, corbeille et mode archives ; invalidation des éléments/curseurs ; réponse acceptée seulement pour la génération, la portée et le compte encore courants. Test différé rouge puis vert, changement de compte inclus. |
| T03 | Moyenne | Une création Vault pouvait écrire dans OpenBao puis échouer avant le commit PostgreSQL. Rejouer l’opération ordinaire créait alors un autre chemin chiffré. | Identité stable à partir de l’opération, comme pour le cas privé ; reçu existant conservé. Injection d’un rollback SQL après écriture réelle, puis reprise sur le même chemin. Aucun changement de migration ou de secret existant. |
| T04 | Moyenne | PostgreSQL normalise les UUID, mais OpenBao utilise des chemins sensibles à la casse. Une même identité pouvait viser deux chemins. | Normalisation des identifiants de chemin et de l’identité du token dans les adaptateurs Vault, Mail et Wallets. Tests sur OpenBao réel : écriture, lecture et rejeu avec UUID mixtes, refus intercompte ; suppression testée pour Vault/Mail. Wallets n’expose pas de suppression dans cet adaptateur. |
| T05 | Faible | La comparaison de rejeu OpenBao de Vault ne normalisait que le premier niveau des objets JSON. | Fonction pure `canonicalValues` partagée via les contrats, également utilisée par le service ; objets imbriqués triés, tableaux conservés dans leur ordre. Le test de reprise change volontairement l’ordre des clés imbriquées. |
| T06 | Faible | Le lockfile du portail contenait `minimatch` 11.0.9, signalé par npm audit. | Mise à jour compatible vers 11.0.12, installation depuis le lockfile, contrôle des types et build ; zéro alerte npm après mise à jour. Pas de montée majeure. |

Le budget T01 porte sur la taille sérialisée des valeurs et non sur la consommation
exacte du tas JavaScript. Le balayage des expirations existe toujours ; seule la
somme répétée des tailles a été supprimée. Aucun gain de latence global chiffré n’est
revendiqué.

## Maintenance des tests et simplification

- Retrait d’un nombre total d’outils Nora figé : le test dérive le nombre local de
  l’inventaire réel et conserve les assertions de présence, filtres et outils distants.
- Attentes navigateur mises en cohérence avec les libellés déjà livrés et la
  suppression antérieure des textes « Sauvegarde automatique » redondants.
- Le menu mobile est testé comme une surface défilable ; il n’est plus supposé
  faire tenir toutes les destinations sans défilement. Les contrôles de focus et
  de navigation du scénario restent exécutés.
- La fixture audio sert les imports versionnés et utilise le même module API que
  la capture, évitant deux états de profil dans un test.
- Les tests du backend Search exécutent leur faux programme avec le Node du test,
  sans dépendre d’un `node` global présent dans le PATH restreint du processus.
  Le PATH de sécurité du backend réel n’a pas été élargi.
- Les diagnostics des deux grandes suites de navigation indiquent désormais l’URL
  de la ressource en erreur. Aucune exclusion générale des 404 n’est ajoutée.

## Inventaire de couverture

| Domaine/service | Contrôles de cette revue | Limite de la preuve |
| --- | --- | --- |
| Application : profils, sessions, compte, conversation et archivage | Tests core/application, isolation HTTP, courses de navigation, listes et archive/corbeille | Les fixtures navigateur ne sont pas un essai multi-utilisateur en production. |
| Chat, copie, PJ, images, fichiers, PDF, voix | Suites navigateur existantes et tests des transports/tailles/origines | Pair vocal simulé ; pas de microphone physique. |
| Projets, mémoire, tâches, règles et délégation | Tests de contrats, budgets, reprise et scénarios UI | Pas d’exécution réelle de modèle ni de tâche payante. |
| Skills, agents, Library et restauration | Tests app d’outbox/checkpoints/reprise ; 70 contrôles Library sur PostgreSQL isolé, protocole MCP et isolation A/B | Pas de restauration dans un compte réel. |
| Vault et saisie privée | PostgreSQL + OpenBao réels isolés, reprise après rollback, versions, suppression reprise, clés ordinaires refusées, restauration avec nouvelle clé du propriétaire | Pas de rotation de clé de chiffrement en production. |
| Wallets | Qualification SQL isolée : RLS, reprise, reçu perdu, récupération limitée ; 12 tests actifs/prix/création ; adaptateur OpenBao réel | Fournisseurs de prix simulés dans les unités ; aucune signature ou transaction. |
| Mail | Types, dépendances, lecture des contrats et adaptateur OpenBao réel avec UUID mixtes et isolation | IMAP/SMTP/OAuth et OCR de bout en bout non réexécutés dans cette revue. |
| Billing | Types, dépendances, tests du domaine et de configuration | Les règles fiscales testent le comportement du code, sans valider une situation fiscale réelle ; pas de facture ni d’encaissement réel. |
| Search | 7 tests du domaine/backend, faux exécutable isolé, annulation et absence de recherche refusée | Pas de recherche Web ni d’abonnement Codex réel utilisé. |
| Memory, Projects, Conversations MCP | Types et audits, frontières d’imports ; client/gateway testés côté app | Leurs suites SQL serveur complètes ne sont pas réexécutées ici. |
| Portail MCP | Lockfile, types, build, audit, HTTP public et services après publication | Pas de parcours administrateur authentifié complet. |

## Résultats et preuves

- Application : `npm run check`, `npm run format:check`, `npm run build` ;
  770 frontières de dépendances, workspaces et 44 routes produit contrôlés.
- `npm test` : 153 tests, 152 réussis et 1 test PostgreSQL optionnel ignoré.
- `npm run test:postgres -- --no-build` : 35 contrôles réussis, conteneur temporaire
  dédié supprimé ; aucun accès à la base de l’application.
- MCP : contrôle des types des dix packages et 336 frontières d’imports réussis.
  Audits de production : zéro alerte hors portail initialement ; zéro après son correctif.
- Library : 70 contrôles réussis sur PostgreSQL isolé.
- Vault : test intégré sur PostgreSQL/OpenBao, puis contrats d’identifiants des trois
  adaptateurs ; [preuve](../../output/qualification/review-2026-12-10/vault.json).
- Wallets : [qualification SQL](../../output/qualification/review-2026-12-10/wallets.json)
  et 12 tests unitaires actifs/prix/création réussis.
- Billing et Search : 21 tests unitaires réussis au total, sans service externe.
- Résultats navigateur consolidés et état de publication : voir la section de clôture.

Les exports de qualification ne contiennent ni valeurs réelles ni credentials.
Les journaux et captures utiles sont dans
`output/qualification/review-2026-12-10/`. Les sorties anciennes de qualification
ne sont pas remplacées en masse par les captures de cette revue.

## Risques et suites recommandées

1. **P2 — reprise des mises à jour Vault.** La création a désormais une identité
   stable avant commit. Le chemin de version d’une mise à jour reste aléatoire :
   une panne entre écriture chiffrée et commit mérite une qualification et un journal
   de réconciliation spécifiques. Observation par lecture, non reproduite dans cette
   revue ; ne pas étendre la garantie du test de création à toutes les mises à jour.
2. **P2 — ressources de qualification.** Le disque racine de `nora-tests` est presque
   plein. Les présents essais utilisent des tmpfs bornés et nettoyés ; prévoir une
   intervention dédiée avant d’y installer d’autres dépendances. Aucun nettoyage de
   données étrangères au travail courant n’a été effectué.
3. **P2 — couverture serveur uniforme.** Transformer progressivement les harnesses
   SQL des services restants pour accepter un répertoire temporaire strictement
   borné, comme Library/Vault/Wallets. Ne pas supprimer les protections qui empêchent
   de tester sur une base existante.
4. **P2 — découpage frontend.** `main.ts` (~1 664 lignes) centralise de nombreuses
   actions ; `remote-data.ts` (~833 lignes) agrège plusieurs domaines. Extraire un
   domaine à la fois avec ses contrats et ses tests de navigation. Un grand changement
   transversal pendant cette revue aurait augmenté le risque sans preuve de gain.
5. **P3 — adaptateurs OpenBao.** Les trois adaptateurs se ressemblent mais leurs
   types, politiques et capacités diffèrent. Factoriser un transport uniquement si
   un package partagé explicite respecte les frontières ; ne pas importer le code
   d’un service dans un autre ni créer un framework d’intégration générique.
6. **P3 — performances.** Ajouter des mesures sur gros historiques, inventaires
   d’actifs et listes de fichiers avant d’introduire caches ou pagination locale.
   Les délais de tests sur serveur 1 Go ne sont pas un benchmark de production.

## Auto-relecture

Diff limité à deux modules applicatifs, leurs régressions et la maintenance des
fixtures ; côté MCP, adaptateurs chiffrés, création Vault, comparaison canonique,
tests et lockfile. Aucun CSS, migration appliquée, permission de worker ou modèle
sandbox modifié. Les reçus existants et les données de compte restent conservés.
Les tests prouvent des scénarios précis, pas l’absence générale de défauts.

## Clôture et publication

Les 45 suites de l’entrée `test:ui` ont finalement réussi, exécutées séparément :
42 suites dans la matrice principale et trois suites initiales de build/MCP.
Les premiers échecs sont conservés dans `browser-initial.json` : attentes obsolètes
corrigées plus haut, réponse `/ui/library/status` ajoutée explicitement aux deux
fixtures de navigation, puis nouvelles exécutions réussies. Un essai PDF a échoué
pendant une reconstruction des assets ; la suite complète repasse après
stabilisation du build, sans changement du lecteur. Aucun 404 n’est masqué.
[Matrice consolidée](../../output/qualification/review-2026-12-10/browser-consolidated.json).

Passerelle et assets publiés sur `dev.natio.re` ; empreintes des modules déployés
comparées au build qualifié, services Web et horloge d’automatisation actifs.
API/worker et données conservés. Vault, Mail, Wallets et portail MCP reconstruits
et redémarrés ; accès MCP anonyme refusé, portail public disponible.

Sauvegardes chiffrées relues hors hôte avant publication. Conteneurs de test,
OpenBao temporaire, credentials de fixture et quatre montages tmpfs possédés par
cette revue supprimés. Les archives privées de récupération ne sont pas dans Git.
Le serveur MCP est versionné localement (`30653d2`) ; aucun remote Git n’y est
configuré. Le dépôt de l’application est synchronisé avec son remote habituel.
