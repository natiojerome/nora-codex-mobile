# Intégration fonctionnelle Nora — plan de référence

> État courant au 8 décembre : voir [bilan et audit](BILAN-2026-12-08.md). Les tranches datées ci-dessous conservent leur contexte historique.

Révision du 3 décembre 2026 après clarification des capacités et qualification.
Le [bilan détaillé](BILAN-2026-12-01.md) décrit le livré, ses limites et les
correctifs. Ce plan remplace les anciennes listes « avant le lot 1 » ; l'historique
des livraisons reste dans QUALIFICATION.md et les revues datées.

## État actuel

| Domaine | État vérifié | Prochain résultat utile |
|---|---|---|
| Interface | Onde, 40 routes, contrôles compacts, sheets de choix, mobile/desktop et URLs lisibles | Conserver ce socle, qualifier les nouveaux parcours sans maquettes de secours |
| Comptes | Onboarding MCP/fournisseur, profils simultanés et accès privés | Administration/récupération d'accès à cadrer seulement si nécessaire |
| Conversations | Fils, titres, modèle/mode par fil, historique, reprise, corbeille | Reprise MCP et délégation durable livrées |
| Sauvegarde MCP | Automatique dès connexion et rattrapage des fils locaux, outbox/reçus, exactitude vérifiée | Snapshot borné et contrôle des changements livrés ; pas de fusion automatique |
| Projets | CRUD MCP versionné, workspaces et fils associés | Pilotage/delegation ; clonage et adoption de dossiers à qualifier séparément |
| Outils/connexions MCP | Trois vues distinctes ; provenance, catalogue MCP découvert, accès modèle et limites explicites | Dépendances de skills structurées et raccordements MCP supplémentaires à qualifier |
| Skills/personnalités | Catalogue/activation, création/import, portées et snapshots | Sélection/création automatique et dépendances qualifiées |
| Mémoire | Gestion sourcée et outils lecture opt-in | Étendre les capacités utiles sans exposer le coffre au modèle |
| File/permissions | PostgreSQL, baux, tentatives bornées, annulation/réconciliation, modes réels | Sous-runs comptabilisés, capacités/budgets par fournisseur et exécuteurs non LLM |
| Modèles | ChatGPT, OpenAI API, OpenRouter, recherche/filtres/tarifs et choix par fil | Routage par spécialiste et quotas raccordés ; coûts consolidés et capacités élargies à qualifier |
| Voix | Dictée native Codex/ChatGPT vers le brouillon, synthèse navigateur | Téléphone réel, voix continue/interruption ; pas de parité complète /voice aujourd'hui |
| Agents | 7 spécialistes configurables sur les 12 identités, dont designer ; délégation durable du harness | DAG et corrections en plusieurs lots ; sous-agents natifs toujours désactivés |
| Automatisations | Horloge autonome, occurrences durables, MCP dédié, agents readonly et script sans LLM, UI Tâches | Événements internes bornés livrés ; webhooks puis exécuteurs supplémentaires |
| Administration | MCP UFW/Caddy lecture/aperçu non exécutable | Mutations avec plans, audit, idempotence et rollback |
| Qualité/exploitation | CI produit, types/frontières, tests backend/PG/UI ; déploiement nora-dev | Seconde VM vierge, restauration et charge ; dette de modularité ciblée |

## Ordre et réception des prochains lots

0. **Stabilisation de l'audit actuel.** Révisions de prompts entre onglets,
   indépendance sync/publication, ressources SQL des snapshots, vérifications
   fournisseurs, polling masqué, provision des personnalités et nettoyage documentaire.
   [Spec](specs/AUDIT-STABILITE-2026-12-01.md). Ne pas étendre le périmètre à de
   nouveaux agents ou automatismes pendant ce lot.
1. **Continuité exécutable MCP — livrée.** Import dans un fil Nora, provenance/historique
   borné, projet et workspace autorisés, liaison stable, reprise sans doublon et
   détection d'écritures étrangères. Ne pas confondre copie sauvegardée et fil
   exécutable ; pas de fusion implicite ou de transfert de raisonnement interne.
   [Spec et limites](specs/REPRISE-CONVERSATIONS-MCP.md). Qualification synthétique
   sans modèle ; pièces jointes conservées seulement dans le service source.
2. **Agents et délégation — première tranche livrée.** Nora interlocutrice unique ; contrat objectif/contexte/
   preuves/limites, sous-runs durables, dépendances, annulation et reprise. Parents
   en attente sans épuiser la capacité des enfants. Sept profils/skills portables,
   réglages par compte, lot de quatre demandes indépendantes, synthèse Nora et
   suivi/clôture humaine d’effets incertains. [Spec](specs/DELEGATION-EQUIPE-DEV.md).
   Dépendance parent/enfants seulement ; DAG arbitraire et multi-lots restent futurs.
3. **Routage, quotas et budgets — première tranche livrée.** Modèle par spécialiste,
   gratuit strict, quotas source, dernier contexte, réservations API/jour UTC,
   tentatives lecture seule et pauses fournisseur. Aucun repli payant automatique.
   Pas de plafond financier garanti ni de routage qualité/coût mesuré.
   [Contrat et limites](specs/ROUTAGE-QUOTAS-BUDGETS.md).
4. **Tâches récurrentes — première tranche.** Service indépendant du chat/LLM, définitions et occurrences
   durables, fuseaux/retards/chevauchements, scripts autorisés et missions agent
   distincts, historique/notifications locales ; MCP dédié réutilisable.
   [Contrat livré et limites](specs/TACHES-RECURRENTES.md).
5. **Flows événementiels — tranche interne livrée.** Règles conversation/tâche,
   statuts terminaux, tâches sans minuteur, reçus et limites de chaîne.
   [Contrat](specs/EVENEMENTS-INTERNES.md). Causalité, déduplication/outbox et
   bornes anti-boucle livrées. Webhooks Standard/GitHub authentifiés et réception
   externe bornée livrés : [contrat](specs/WEBHOOKS-ENTRANTS.md). Exécuteurs du lot4 réutilisés.
6. **Notifications/PWA — première tranche livrée.** Centre par profil, Web Push
   opt-in, sessions/abonnements isolés, reprise bornée et liens authentifiés.
   [Contrat et validation téléphone](specs/NOTIFICATIONS-PUSH.md). Tests manuels
   reçus sur téléphone et portable, confirmés le2 décembre. Réception métier et
   verrouillage/app fermée/reprise réseau encore à distinguer de ces tests.
   Voix continue et interruptions laissées de côté par décision de Jérôme ; dictée
   et saisie manuelle conservées. Capacités mobiles natives/Capacitor restent distinctes.
   Le délai de démarrage et le transport du chat restent des sujets mesurés,
   sans ajouter une connexion persistante non demandée dans l'audit actuel.
7. **Autres capacités CLI/MCP et fichiers.** Matrice de couverture par fonction,
   outils tiers et autorisations, images/PDF, reprise/commandes/approbations à qualifier.
   Ne pas promettre « tout Codex » sur la base de l'envoi texte et de la dictée.
8. **Administration et exploitation.** Mutations UFW/Caddy via plans persistants,
   droits limités, audit/rollback et accès SSH préservés ; installation intégrale
   depuis une seconde VM vierge et vérification de mise à jour.
9. **Sauvegardes/restauration du harness.** Chantier automatique reporté selon la
   décision existante ; ne pas confondre Git ou les sauvegardes pré-déploiement
   avec une restauration complète des bases/fichiers/credentials.

## Décisions à présenter au bon moment

Rôles des quatre identités encore disponibles si besoin ; plafonds avant repli payant ; horaires/fuseau
et effets autorisés avant une routine concrète ; événements/authentification
avant exposition externe. Les préférences mineures et lectures ne demandent pas
de validation supplémentaire. Les sauvegardes de sécurité restent autorisées.

## Règle de livraison

État réel → spec/erreurs/critères → tranche verticale → tests adaptés et PostgreSQL
temporaire si stockage/API → UI remplie et erreurs sur petit écran → auto-revue et
corrections → sauvegarde/déploiement → contrôle HTTPS → GitHub et docs.
Tests modèle réels opt-in et budgétés. Préserver les données et le design validé.
La qualification d'un fichier de skill ne prouve pas l'exécution de ses scripts.
La présence des outils Nora Core dans le chat de développement ne prouve pas
leur intégration dans le nouveau produit.


## Priorité confirmée — 2 décembre 2026

Consolider conversations et coordination des spécialistes. Premier lot :
[suivi de l'équipe dans la conversation](specs/SUIVI-EQUIPE-CONVERSATION.md),
actualisation bornée, phases lisibles, modèle effectif et lecture humaine préservée.
Audit de reprise livré le3 décembre : caches/curseurs préservés, rattrapage de gaps,
lectures sérialisées et séquences monotones, reprise online/visible et gardes de
profil. Voir [spec](specs/REPRISE-LECTURES-CONVERSATIONS.md) et
[auto-revue](reviews/REPRISE-LECTURES-CONVERSATIONS.md). Qualification suivante :
notifications sur appareil réel, notamment verrouillage/fermeture/reprise réseau. Aucun nouveau mode vocal ni changement de moteur/fournisseur implicite.

## Contrôles Onde — intégration du 2 décembre

Les cinq ajustements approuvés sont raccordés aux contrats existants : bandeau de
ressources, focus ardoise, selects en sheets, pied de pagination des modèles et
création courte avec projet facultatif/recherche MCP paginée. Les limites du profil
restent séparées des mesures. [Spec](specs/CONTROLES-ONDE-INTEGRATION.md),
[auto-revue](reviews/CONTROLES-ONDE-INTEGRATION.md). Aucun changement du moteur,
des permissions, de la file ou des préférences versionnées.

## Inventaires du 3 décembre

[Contrat outils/skills/MCP](specs/OUTILS-SKILLS-CONNEXIONS.md) et [sources de vérité](architecture/CAPACITES.md). Les outils internes des fournisseurs/Codex restent non énumérés ; aucune permission n’est déduite d’un skill ni des annotations d’un serveur.

## Ajout des MCP distants — 3 décembre

Tranche verticale : contrat indépendant du moteur → stockage privé et client SDK MCP → gestion HTTP par profil → courtier worker → dynamicTools → overlay et inventaire → qualification. Public, Bearer et OAuth public PKCE ; sélection explicite, portée projet, droits et schémas versionnés, rotation et réconciliation. [Spec](specs/AJOUT-CONNEXIONS-MCP.md), [auto-revue](reviews/AJOUT-CONNEXIONS-MCP.md).

Les outils ajoutés sont destinés aux tours interactifs de Nora ; pas de propagation implicite aux sous-agents/automatisations. StdIO, réseaux privés et clients OAuth confidentiels exigent une tranche distincte. La réception des notifications après verrouillage/fermeture/reprise réseau reste à vérifier physiquement ; ce lot ne la revendique pas.

## Unification MCP — 3 décembre
Remplacer les circuits séparés par un registre, un transport SDK et un courtier communs, puis qualifier la reprise des accès existants. La clé des services intégrés reste liée au compte ; permissions d’outils et usages applicatifs distincts. [Spec](specs/UNIFICATION-MCP.md), [auto-revue](reviews/UNIFICATION-MCP.md). Les restrictions stdio/réseau privé et notifications physiques ne changent pas.

## Onboarding et identité — 3 décembre

Conserver l’authentification MCP unifiée, raccourcir les textes et unifier le parcours en quatre étapes. Nom et avatar propres au profil, choisis pendant la configuration puis dans Réglages ; identité transmise aux nouvelles missions sans changer les permissions. Reprise sans secret, erreurs de sauvegarde sans faux succès, isolation et absence de réonboarding forcé : [spec](specs/ONBOARDING-IDENTITE.md), [architecture](architecture/IDENTITE-ASSISTANTE.md), [auto-revue](reviews/ONBOARDING-IDENTITE.md). Audit structurel des 40 vues et suites métier distinctes ; sauvegarde privée et contrôle HTTPS avant livraison.

## Catalogue humanoïde — 3 décembre 2026
CRUD par compte et guides structurés implémentés ; migration020 additive, reçus et versions, compilation et snapshots de délégation qualifiés. Voir specs/AGENTS-CRUD-ET-AVATARS.md et reviews/AGENTS-CRUD-ET-AVATARS.md. Prochaine vérification utilisateur : nouveaux portraits et gestion des profils sur dev.natio.re. Qualification physique des notifications toujours distincte et en attente.

## Audit global — 3 décembre
Portraits v7 intégrés ; en-tête et menu commun corrigés, destinations Mémoire/Personnalité rétablies, contexte des liens/Prompts explicite, modèle de fil et retours sans sélection rectifiés. Matrice de qualification : reviews/AUDIT-GLOBAL-PARCOURS.md ; auto-revue : reviews/AUDIT-GLOBAL-ET-AVATARS.md. Finaliser publication et preuves HTTPS sans altérer les connexions existantes. Notifications physiques distinctes.

Lot publié et qualifié en HTTPS (source c3e43ae) : voir output/playwright/global-audit. Recueillir le retour utilisateur sur l’interface corrigée ; notifications physiques restent à qualifier séparément.


## 4 décembre — Gestion commune des agents

Périmètre du lot : fiche principale composée des services existants, présentation commune avec les spécialistes, Settings recentré sur le compte, limites d’exécution des spécialistes effectivement appliquées et figées. Contrat et critères : [FICHES-AGENTS-UNIFIEES.md](specs/FICHES-AGENTS-UNIFIEES.md). Régression et publication conditionnent la livraison ; aucun outil externe ou nouveau rôle n’est activé par ce lot.
