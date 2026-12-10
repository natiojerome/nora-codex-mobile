# Agents et skills — auto-revue du 10 décembre 2026

## Constats et corrections

Dix agents et dix skills examinés. Aucun skill strictement dupliqué : les dix
spécialités restent utiles. Alma, Jules et Adam avaient toutefois la même
personnalité et des sections génériques identiques. Leurs exemples répétaient
leur mission. Les dix profils ont été réécrits avec des limites concrètes.

| Agent | Responsabilité | Skill |
| --- | --- | --- |
| Atlas | Frontières, contrats et migrations structurelles | dev-architecture |
| Iris | Parcours et conception visuelle | dev-product-design |
| Lin | Implémentation des interactions navigateur | dev-frontend |
| Milo | Métier, API, persistance et adaptateurs serveur | dev-backend |
| Léa | Qualification par exécution | dev-quality |
| Oscar | Revue du diff et des appelants | dev-review |
| Sacha | Installation et livraison applicatives sur ressources existantes | dev-operations |
| Alma | Documents de facturation et échéanciers | ops-comptabilite |
| Jules | E-mails et envois autorisés | ops-messagerie |
| Adam | Ressources fournisseur, domaines et DNS disponibles | ops-infrastructure |

Chaque personnalité décrit une posture de travail en une ou deux phrases.
Les descriptions des skills précisent leur déclenchement ; leur corps décrit
la méthode. Les trois procédures opérationnelles sont découpées en étapes.
Les sept procédures techniques conservent leurs invariants utiles.

Les cadres communs répétés dans sept fichiers sources ont été supprimés : le
cadre est déjà ajouté par agentMarkdown pour l’exécution et l’export. Ces sept
blocs n’étaient pas importés par le générateur ; leur retrait seul ne réduit
donc pas le contexte du modèle. La réduction des instructions assemblées vient
bien de la réécriture des profils et procédures.

Les limites suivantes sont explicites : conception/implémentation, tests/revue,
livraison/ressources fournisseur. Alma ne représente pas un conseil fiscal ou un
service d’encaissement. Jules ne reçoit pas implicitement WhatsApp. Adam signale
les fonctions absentes du contrat fournisseur, notamment la configuration mail
lorsqu’elle n’est pas disponible.

## Portée et limites

Identifiants, noms, associations de skills et services MCP conservés. Les
personnalisations restent prioritaires et les missions planifiées gardent leur
instantané. Aucun nouveau droit ni changement du moteur de délégation.

Cette revue porte sur les définitions de l’équipe, pas sur tous les skills
externes installés dans l’environnement de développement. Elle ne mesure pas
la qualité des réponses d’un modèle réel. Une personnalité distincte n’est pas
une preuve d’efficacité ni une nouvelle capacité technique.

## Validation

Résultats et publication : voir les preuves dans
[qualification/agent-definitions](../qualification/agent-definitions/).

Mesure reproductible sur les instructions réellement assemblées des dix agents :
26 494 → 22 182 caractères (−16,3 %). Il s’agit de caractères, pas d’une mesure de
tokens ou d’un gain de performance. Missions et personnalités toutes distinctes ;
les champs de routage restent sous les seuils de troncature de nora_team.

Types, formatage, build et suite de tests passent : 163 réussites, 1 test SQL
optionnel ignoré. Après les deux dernières corrections éditoriales, le backend
a été recompilé et la suite complète rejouée. Les dix SKILL.md passent le
validateur Agent Skills. Pas de nouvelle qualification PostgreSQL : stockage,
file et API inchangés.

Éditeur vérifié aux quatre largeurs sur fixtures ; profils Alma, Jules et Adam
inspectés sur le compte réel à 320/390/768/1440 px, sans débordement ni erreur JS
pendant les vérifications. Le rendu mobile a été relu visuellement. Les missions,
personnalités et associations de skills des dix profils retournés au compte
correspondent aux sources révisées.

Définitions publiées dans les releases API et worker agent-definitions-20261210 ;
ancien code conservé pour retour arrière, sans migration ni mutation de données.
Le catalogue installé correspond au hash de l’artefact testé. Aucun essai de
génération LLM réelle ni certification universelle du routage.
