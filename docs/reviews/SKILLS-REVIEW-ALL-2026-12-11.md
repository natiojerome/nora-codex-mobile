# Revue globale des skills — auto-revue du 11 décembre 2026

## Périmètre et décisions

Les 14 skills d’équipe précédents et les 5 skills système effectivement visibles
dans l’app ont été examinés. Les autres plugins du poste de développement ne sont
pas le catalogue de cette application.

Huit anciennes méthodes regroupaient plusieurs parcours aux entrées et effets
différents. Elles deviennent des cadres d’orientation compatibles avec les
sélections existantes ; 22 workflows ciblés les complètent. La revue de code et
les cinq méthodes comptables gardent leur découpage cohérent. Résultat : dix
agents et 36 skills d’équipe, sans nouvel agent ni nouvelle permission.

| Agent | Cadre existant | Workflows sélectionnés par défaut |
| --- | --- | --- |
| Atlas | dev-architecture | dev-contrats, dev-migration |
| Iris | dev-product-design | design-parcours, design-composants, design-revue |
| Lin | dev-frontend | frontend-interface, frontend-navigation |
| Milo | dev-backend | backend-api, backend-persistance, backend-integration |
| Léa | dev-quality | test-parcours, test-reprise |
| Oscar | dev-review | Conservé seul : diff, preuve, constats et gravité forment un workflow |
| Sacha | dev-operations | ops-deploiement, ops-diagnostic, ops-restauration |
| Alma | ops-comptabilite | ops-devis, ops-facture, ops-avoir, ops-echeancier |
| Jules | ops-messagerie | mail-lecture, mail-brouillon, mail-envoi, mail-pieces-jointes |
| Adam | ops-infrastructure | infra-serveur, infra-dns, infra-suppression |

Chaque workflow indique ses entrées, étapes, erreurs pertinentes et preuve de fin.
La séparation suit un changement de résultat attendu, pas un outil isolé. Lire,
préparer et envoyer un e-mail ne sont pas trois variantes du même effet. À
l’inverse, envoyer puis réconcilier une réponse perdue fait partie du même parcours.

## Frontières et doublons corrigés

- Conception de contrats et plan de migration distingués de leur implémentation.
- Parcours, composants et rapport UX distingués ; design-revue reste une mission
  de lecture et rapport, sans correction implicite.
- Interaction/formulaire et navigation distinguées, avec même fil/brouillon.
- API, transition persistante et adaptateur externe ont des invariants distincts.
- Qualification d’usage et qualification de reprise se complètent ; elles ne
  remplacent pas la revue du diff d’Oscar.
- Déploiement, diagnostic et restauration ont des entrées/effets différents.
- Serveur, DNS et destruction ciblée distingués ; pas de skill fictif d’achat de
  domaine, de volumes ou de création de boîtes sans outil correspondant.
- La messagerie emploie les vrais noms mail_accounts et mail_folders. Le corps
  transmis à mail_draft_save est body.text/html, sans signature ; le mot « base »
  désigne le corps éditable, pas un paramètre à inventer.

Les cadres gardent les invariants partagés et une méthode générale utilisable
seule. Les modules portent les détails spécifiques, sans recopier la personnalité,
le cadre d’autorité ou le rôle de chaque agent. Le corps sélectionné est assemblé
une fois. Les anciens noms et choix explicites de skills restent valides ; une
surcharge utilisateur n’est pas remplacée par le nouveau défaut.

## Revue des cinq skills système

| Skill natif | Décision et dépendances |
| --- | --- |
| imagegen | Conserver le paquet : génération/édition, sorties et ressources sont déjà distinguées. L’outil image intégré ou le CLI/API explicitement choisi sont des dépendances ; leur présence/fonctionnement n’est pas certifié pour tous les fournisseurs. |
| openai-docs | Conserver son périmètre spécifique OpenAI/Codex. Il ne devient pas un guide générique pour les autres fournisseurs ou pour tout sujet LLM. |
| review-agent | Conserver le workflow délégué, en lecture seule. Chevauchement fonctionnel avec dev-review, mais intégration native distincte ; pas de copie ajoutée à Oscar. |
| skill-creator | Conserver méthode de création, validation et ressources conditionnelles. Le validateur de format ne prouve pas l’efficacité d’un skill. |
| skill-installer | Conserver installation depuis catalogue ou dépôt, dépendante du réseau/authentification et des scripts fournis ; aucune installation exécutée pour cette revue. |

Ces fichiers système appartiennent au paquet du moteur. Ils ont été lus et leur
frontmatter vérifié, sans fork ni réécriture locale qui serait perdue à sa mise
à jour. Les 36 méthodes métier restent en français et sans dépendance au
fournisseur LLM. Les cinq méthodes système conservent leur langue et leur portée
d’origine, parfois spécifiques au harness ou à un produit.

## Contrats et compatibilité

Lecture tools/list directe et fraîche pour Billing, Mail, GitHub, Hetzner et
OVHcloud. Les catalogues exposés et mémorisés concordent en noms : respectivement
49, 19, 11, 11 et 10 outils. Les 50 noms exacts cités dans les méthodes existent.
Aucun rafraîchissement de configuration ni changement de clé/grant nécessaire.

Les méthodes distinguent dépendance exposée et fournisseur configuré. Elles ne
prouvent pas un accès réel à Hetzner/OVH ni l’existence d’un outil non annoncé.
confirmed représente l’intention déjà autorisée pour une cible ; une nouvelle
cible ou dépense hors plafond reste une décision matérielle à retourner à Nora.
Les limites réelles de contrat sont conservées sans ajouter de limite produit.

La bibliothèque portable exporte bien 36 skills et dix agents ; les dépendances
par agent restent dans son contrat existant. Les identifiants, portraits, rôles,
périmètres MCP et anciennes sélections sont conservés. Le chargement actuel reste
celui des corps sélectionnés, sans lecteur différé fictif ni références à des
fichiers supposés présents dans le workspace d’un autre projet.

## Qualification et publication

- 36 Markdown validés, corps uniques, catalogue généré reproductible.
- Types, 790 frontières, formatage et build passent ; 164 tests réussis, un SQL
  optionnel ignoré. Après ajustement d’une assertion de non-duplication, backend
  reconstruit et cinq tests profils/délégation repassés.
- Pas de nouvelle suite PostgreSQL : définitions et sélection par défaut, sans
  changement de stockage, file, schéma ou contrat API.
- Parcours existant d’édition Agents qualifié sur fixtures.
- Vérification dans le compte réel : contenu/copie complets des 36 méthodes,
  accès aux méthodes sélectionnées depuis les dix profils, géométrie à
  320/390/768/1440 px, captures relues et aucune erreur JavaScript. Les deux dernières précisions
  éditoriales (nom complet d’outil et passage de main via Nora) ont été recompilées,
  vérifiées par cinq tests puis relues/copiées sur la release finale.
- Publication API/worker skills-review-all-20261211-r2 sous verrou d’admission
  file/voix, sans mission active/en attente. Anciennes releases conservées,
  aucune migration de données. Le web et le broker natif restent inchangés.

Aucun envoi d’e-mail, achat, création/suppression de ressource ou appel LLM réel.
Les méthodes et leur raccordement sont qualifiés ; leur efficacité par modèle,
les API payantes des skills système et les fournisseurs non configurés restent
à qualifier dans leurs périmètres et budgets respectifs. Cette revue est une
**auto-revue**, pas une validation indépendante de comportement par un autre modèle.

[Assemblage et affectations](../qualification/skills-review-all/assembly.json),
[contrats frais](../qualification/skills-review-all/contracts.json),
[inventaire natif](../qualification/skills-review-all/native-inventory.json).
