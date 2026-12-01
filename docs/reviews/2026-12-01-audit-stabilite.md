# Auto-revue — bilan et stabilisation du 1 décembre 2026

Auto-revue ciblée, pas de revue indépendante. Point de départ : 9b511e2.
Spécification préalable : ../specs/AUDIT-STABILITE-2026-12-01.md.
Bilan produit : ../BILAN-2026-12-01.md.

## Constats reproduits et corrigés

- **P1 — Pool SQL épuisable pendant un envoi.** composeData choisissait la
  personnalité en empruntant pool.query dans la transaction submit. Un pool d'une
  connexion produisait « timeout exceeded when trying to connect » après environ
  cinq secondes. Le resolver PostgreSQL reçoit désormais le client déjà emprunté ;
  le contrat PersonaResolver du domaine reste sans SQL. Deux envois réussissent
  avec ce pool d'une connexion et conservent leurs snapshots.
- **P1 — Édition de prompt entre onglets.** Le second onglet écrivait la révision
  courante dans le localStorage commun ; le premier utilisait cette nouvelle
  révision avec son ancien texte. Le test recevait 200 et écrasait la version
  enregistrée, au lieu de 409. La révision d'ouverture reste sur le formulaire,
  y compris après un rendu, et sert à l'édition/suppression. Le conflit conserve
  le texte local et la révision serveur. Double soumission du même formulaire
  bloquée avant tout await ; bouton désactivé et aria-busy pendant la sauvegarde.
- **P2 — Inscription d'un profil interrompant les suivants.** Exception enroll
  reproduite ; la boucle collecte désormais les erreurs par profil. Le cycle de
  publication tourne même si la découverte des comptes échoue. Événements
  techniques avec compteurs uniquement, aucun credential ou message privé.
- **P2 — Installation initiale des personnalités.** configure.py ne créait pas
  leur répertoire et limitait l'unité API à /tmp. Provision privée partagée avec
  deploy-runtime.py, owner/groupe exacts et mode 0700, refus des fichiers/symlinks/
  dossiers étrangers ou trop permissifs sans adoption/écrasement.
- **P2 — Consignes générées et mode réel.** La phrase lecture seule systématique
  disparaît des nouveaux AGENTS.md. Les fichiers existants, notamment personnalisés,
  restent conservés ; l'API/sandbox reste l'autorité sur les droits.

## Optimisations et cohérence

Vérifications fournisseurs lancées en parallèle, requêtes identiques simultanées
partagées et cache positif de 30 secondes lié à l'empreinte de clé. Le test utilise
un transport bloqué jusqu'au départ des deux vérifications, confirme une requête
par fournisseur pour deux consultations simultanées et vérifie une clé remplacée.
Aucune mesure de gain de latence en production n'est déduite de ce test.

Polling de statut de sauvegarde arrêté quand le document est masqué, repris
lorsqu'il redevient visible. Test navigateur négatif sur une durée supérieure
à l'intervalle de fraîcheur. Pas de changement du transport chat ou de la voix.
Bloc de rendu mort retiré ; TypeScript refuse maintenant le code inaccessible.
Libellés nom/affichage/masquage/prompt corrigés pour refléter le stockage profil.
Docs principales réconciliées au lieu d'ajouter un état contradictoire à leur fin.

## Revue des frontières et limites

Le profil reste issu du cookie serveur puis du contexte de requête ; les en-têtes
d'intention ne donnent pas accès à un autre compte. Modes, quotas matériels et
règles natives restent inchangés. Le callback SQL de snapshot est propre à
l'adaptateur PostgreSQL et à l'assemblage ; aucun type pg ajouté aux contrats/core.
Les nouveaux helpers ont une responsabilité limitée et un cas de test concret.

Les gros points d'entrée UI/gateway restent à découper lors des prochains lots.
Longues conversations, pagination sous gros volume, équité et charge multi-profils
restent à mesurer. Les anciens AGENTS.md peuvent encore prescrire leur politique
initiale ; ils ne sont pas migrés implicitement. La qualification de la primitive
d'installation ne remplace pas un déploiement complet sur une VM vierge.

## Validation

72 tests backend réussis (groupe PostgreSQL exécuté séparément), 25 tests
PostgreSQL isolés, 17 suites UI, quatre tests de provision privée et trois contrôles
du bundle. Types/frontières, format, build et unités systemd vérifiés. Qualification
Codex native sur fixtures sans appel modèle. Après mise à jour de la dépendance :
npm ci, contrôles/backend, PostgreSQL et qualification native rejoués avec succès.
npm audit production : zéro vulnérabilité connue au contrôle du 1 décembre.

Sauvegardes privées état/base puis déploiement API/broker/worker/gateway/assets.
Audit HTTPS : 37 routes × quatre formats, conversation sur cinq formats, assets
conformes, aucune écriture bloquée ni erreur, QA révoquée. Les dix conversations
et 44 messages sont identiques au MCP ; quatre anciennes copies vides archivées.
cross-spawn 7.1.2 vérifié dans les quatre releases actives. Vue Réglages déployée
examinée ; design Onde conservé. Pas de test humain sur téléphone physique ni de
nouvelle génération LLM. Installation complète sur nouvelle VM non exécutée.
Preuves : qualification/audit-2026-12-01.


\nContrôle des dépendances de production : cross-spawn 7.0.6, transitif du client
MCP, était signalé par npm audit. Version verrouillée portée à 7.1.2, sans changer
la version du SDK ni les autres dépendances. L'avis vise l'exécution de batchs
Windows et précise que les autres plateformes ne sont pas affectées ; ne pas
présenter ce résultat comme une compromission du serveur Ubuntu.
Source : [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m).
Le contrôle npm audit production high/critical est ajouté à la CI.
