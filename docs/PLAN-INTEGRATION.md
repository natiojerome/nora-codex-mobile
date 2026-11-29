# Intégration fonctionnelle Nora — plan de référence

Révision du 28 novembre 2026, demandée par Jérôme après validation du design Onde.
On conserve l’UI validée et intègre un lot à la fois, jusqu’au service réellement utilisé.
Le présent plan prime sur les anciens états de livraison des maquettes.

## État audité avant ce lot

| Domaine | Réalité observée | Manque |
|---|---|---|
| UI | Onde, URLs lisibles, mobile/desktop, overlays | Raccorder les nouveaux modules sans écrans fictifs |
| Compte/fournisseurs | Compte MCP, ChatGPT/API/OpenRouter, modèle par fil et défaut | Routage automatique qualifié et budgets |
| Conversations | Fil/titre/modèle persistants, reprise, annulation, historique | Lien au projet/workspace et synchronisation MCP des nouveaux messages |
| File | PostgreSQL, tentatives, baux, reprise/réconciliation | Délégation comptabilisée et exécuteurs non LLM |
| Workspaces | Seul demo provisionné, demandes web en lecture seule | Association aux projets et politiques explicites |
| Skills | 5 skills système découverts par le vrai Codex ; pas d’interface | Catalogue/activation, puis création/import et portée projet |
| Projets/MCP | CRUD versionné, historique partagé en lecture, outils Projets lecture activables | Mémoire au moteur, autres capacités, mutations contrôlées |
| Agents | 12 identités visuelles, aucun sous-agent natif autorisé | Contrats de délégation, queue/budgets, rôles à décider |
| Voix | Dictée locale/navigateur et lecture, capture synthétique qualifiée | Téléphone réel, continu, interruption, notifications |
| Automatisations | Architecture approuvée, moteur non raccordé | Ordonnanceur durable, scripts, horaires puis événements |
| Administration | MCP UFW/Caddy de lecture/aperçu | Exécuteurs, audit et rollback ; pas de mutation modèle aujourd’hui |
| Qualité | Types/frontières, Prettier, node:test, PostgreSQL isolé, Playwright | Remplacer l’ancien point d’entrée CI Station claire par les suites produit actuelles |

## Ordre et réception des lots

1. **Skills natifs — catalogue et activation** (livré). Port typé, vrai skills/list
   et skills/config/write ; UI et persistance réelle, aucun appel de génération.
   Contrat détaillé : specs/SKILLS-NATIFS.md. La découverte ne prouve pas qu’un skill
   a été exécuté ni que ses dépendances sont disponibles.
2. **Projets ↔ workspaces ↔ conversations.** Identité serveur, répertoire local autorisé,
   AGENTS.md standard et contexte projet, exportable. Un nouveau fil se rattache au bon
   projet, reprise sans changement de workspace ni duplication. Écriture reste désactivée
   jusqu’à un lot de permissions validé ; aucun déplacement de projet existant implicite.
3. **Création/import de skills**, puis **personnalité Nora dans un lot distinct**. SKILL.md portable, validation,
   références locales ; profils Markdown, préférences typées, portée installation/projet/fil.
   Version effective tracée par run. Une personnalité n’étend jamais les droits.
4. **Mémoire MCP et continuité partagée.** Recherche sourcée, provenance et édition/oubli
   explicites ; baux Conversations et déduplication. Les secrets restent dans le Coffre.
5. **Agents et délégation.** Nora seule interlocutrice ; contrat mission/résultat/preuves,
   sous-runs dans la même capacité, parents en attente sans impasse, annulation et reprise.
   Les noms ne fixent pas les rôles ; pas de multi-agent natif non comptabilisé.
6. **Routage modèles et budgets.** Capacités réelles, coût/latence, backoff, circuit breaker,
   gratuit distinct de l’abonnement ; aucun repli payant sans plafond autorisé.
7. **Tâches récurrentes.** Exécuteurs déterministes autorisés et missions d’agent séparés,
   service indépendant du chat/LLM, fuseaux, retards/chevauchements, occurrences durables.
8. **Flows événementiels.** Événements internes puis webhooks authentifiés, causalité,
   déduplication, outbox/reprises, bornes anti-boucle. Réutilise les exécuteurs du lot 7.
9. **Voix continue et notifications.** Interruptions, reprise du brouillon, permission micro,
   appareils réels ; web push/Capacitor selon besoins, sans dépendance au fournisseur LLM.
10. **Contexte, quotas et resets.** Télémétrie réelle du moteur et différences fournisseurs,
    affichage compact. Ne pas inventer une limite absente ni les dates de reset.
11. **Administration et installation.** Mutations UFW/Caddy via plans versionnés audités,
    accès SSH préservés, rollback ; installation seconde VM vierge, permissions qualifiées.
12. **Sauvegardes/restauration.** Après structure des données stabilisée, conformément au
    report demandé ; Git n’est pas une sauvegarde des états privés et services MCP.

Les lots 4 et 9 peuvent être avancés si un besoin concret le justifie, sans cacher une
nouvelle concurrence. On n’entame pas deux lots backend à moitié pour remplir le menu.

## Décisions à présenter au bon moment

- Avant les écritures : périmètres et permissions réelles des workspaces/outils.
- Avant délégation automatique : rôles des identités et besoins métiers précis.
- Avant repli payant : plafonds et politique d’escalade ; pas de budget inventé.
- Avant automatisation concrète : horaires/fuseau et effets autorisés quand ils manquent.
- Avant exposition publique : transport/authentification et événements concernés.
Ces décisions ne bloquent pas le catalogue de skills ni les travaux réversibles déjà autorisés.

## Règle de livraison par lot

Lire les specs et le code effectif → contrat et cas d’erreur → implémentation verticale
modulaire → tests unitaires et intégration réelle adaptée → PostgreSQL isolé si API/stockage
change → navigateur avec données et erreurs → revue du diff/corrections → déploiement avec
retour arrière → contrôle déployé → commit/push et état mis à jour.
Les scénarios LLM réels restent opt-in et budgétés. Pas de nouvel outil/framework si les
outils existants couvrent le besoin. Les droits du compte MCP, du filesystem et de la file
restent vérifiés par le code, pas par une instruction de modèle.

## Livraison du premier lot

Catalogue et activation native livrés sur `https://dev.natio.re/skills`.
Qualité : TypeScript/frontières, format, build, 28 tests unitaires/intégration réussis,
12 tests PostgreSQL isolés, huit suites navigateur réussies et qualification native
sans appel LLM. Contrôle du site réel réussi, session opérateur temporaire révoquée.
Auto-revue : reviews/2026-11-28-skills-natifs.md.

Le lot 2 relie les projets, workspaces et conversations ; contrat :
[PROJETS-WORKSPACES-CONVERSATIONS](specs/PROJETS-WORKSPACES-CONVERSATIONS.md).
Après sa réception, le prochain lot sera la création/import de skills portables.
Les autres lots restent planifiés, sans écrans de remplacement ni fonctionnalités simulées.

## Livraison du lot 2

Lien projet/workspace/fil livré et déployé : création depuis la fiche, fils filtrés par
projet, sous-titre, composeur contextualisé et reprise sans changer de workspace.
Migration additive, AGENTS.md initial préservé, exécution read-only.
30 tests backend, 13 tests PostgreSQL, neuf suites navigateur, vrai Codex sans génération
et contrôle des droits du broker réel réussis. Revue et limites :
[2026-11-28-projets-workspaces](reviews/2026-11-28-projets-workspaces.md).
Lot 3 : [création/import de skills](specs/CREATION-IMPORT-SKILLS.md).
Ensuite : personnalités Nora dans un lot distinct, sans étendre les permissions.

## Livraison du lot 3

Création/import local de skills livré dans /skills, via aperçu, portée explicite et
installation sans écrasement. Bytes et arborescence des ressources conservés ; scripts
non exécutés. Validation YAML réelle et reçu idempotent, reprise après reload.
34 tests backend, 13 PostgreSQL et dix suites UI réussis, qualifications avec Codex et
broker déployé sans génération ; preview réel testé sans installation utilisateur.
Prochaine tranche : personnalités Nora portables et préférences effectives par portée.

## Personnalités — tranche livrée

Profils Markdown par portée et préférences de réponse raccordés ; snapshot par run,
contrôles d’héritage/isolation, CAS et reprise native en cas de changement d’instructions.
39 tests backend, 14 PostgreSQL et onze suites navigateur réussis. Qualif native sans
LLM et API déployée avec contexte temporaire nettoyé. Référence :
[PERSONNALITES-PREFERENCES](specs/PERSONNALITES-PREFERENCES.md).
Prochain lot : mémoire MCP et continuité partagée, à spécifier avant raccordement.

## Mémoire MCP — tranche verticale

[Contrat](specs/MEMOIRE-MCP.md) : recherche paginée, détail avec provenance/contexte,
création/édition/oubli confirmé et révisions dans Onde. Outils modèle de lecture
uniquement, option distincte désactivée par défaut, sans accès au coffre.
CAS, création idempotente après coupure, verrou d'écriture navigateur et relecture
avant correction en conflit ; aucun contenu conservé dans le stockage navigateur.
L'empreinte des outils provoque une reprise native avec historique borné si les
permissions changent. Le contrat projectId→id de l'outil Projets est corrigé.

Le jalon « mémoire et continuité partagée » reste ouvert : Conversations n'a pas
encore de clé sur cette installation. Lot suivant : spec de synchronisation avec
outbox persistante, correspondance des UUID, baux/renouvellement, ordre des messages,
reprise sans doublons et consentement explicite. Ne pas confondre mémoire partagée
et archivage des messages ; aucune migration des fils existants implicite.

## Continuité Conversations — première tranche

Spec [PUBLICATION-CONVERSATIONS-MCP](specs/PUBLICATION-CONVERSATIONS-MCP.md).
Copie explicite par fil des échanges réussis et terminés vers le MCP : liaison
UUID/compte persistante, outbox, fencing et publication bornée sans appel LLM.
Pause/reprise, états réels et lien vers l’historique partagé dans un overlay Onde.
Les requêtes sont rejouées avec leur reçu après coupure ; le bail distant court
protège uniquement la publication d’une réponse déjà calculée.

Le jalon de continuité reste ouvert : autorisation Conversations à obtenir dans
l’interface pour l’essai distant réel, puis reprise des copies dans un fil local
avec contexte borné et provenance. Pas de migration globale, fusion implicite ou
exécution du modèle sous bail distant dans cette première tranche. Les fils
existants restent locaux sans action explicite de leur utilisateur.

## Réception réelle de la publication — 29 novembre, soirée UTC

Autorisation Conversations obtenue et vérifiée. Publication réelle, pertes de
réponse après commit, idempotence, expiration de bail, pagination et arrêt en cas
d’écriture étrangère passent ; UI HTTPS/pause/reprise/reload qualifiés. L’état
authorized après pause a été corrigé. Les tests généraux et la voix serveur passent.
L’étape « autoriser Conversations avant qualification » n’est plus un blocage.

Prochain lot : spécifier l’import/reprise d’une copie dans un fil local avec
provenance, contexte borné et liaison projet/workspace vérifiée. Les publications
ne deviennent pas une fusion bidirectionnelle ou une exécution sous bail distant.
