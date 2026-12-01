# Équipe de développement et délégation durable

## Parcours

Nora reste l'interlocutrice de l'utilisateur. Les identités visuelles existantes
reçoivent des profils spécialistes, une personnalité et des skills portables.
Le catalogue expose les capacités réellement raccordées. Les réglages du compte
peuvent désactiver ou personnaliser un spécialiste ; le plan fige sa version avant
exécution. Il ne crée ni compte utilisateur ni nouvelle autorisation.

L'outil de délégation de Nora accepte un lot borné de quatre demandes indépendantes,
chacune avec un objectif et un contexte explicites. Nora rend le contrôle au harness,
puis les enfants sont exécutés par la même file durable que les missions ordinaires.
Aucun enfant ne peut déléguer à nouveau. Une mission parent accepte un seul lot ;
la synthèse finale revient à Nora après la terminaison des enfants.

## Identité, permissions et contexte

Chaque enfant conserve le compte, le projet, le workspace et les permissions du
parent. Le modèle est hérité par défaut ou choisi selon la route du spécialiste
(voir ROUTAGE-QUOTAS-BUDGETS.md). Aucun repli payant automatique, clé ou droit
supplémentaire. Les outils distants ne sont pas copiés implicitement.
Le profil et les instructions de skills sont figés au plan, puis enregistrés dans
le snapshot de personnalité de l'enfant. Le contexte explicite reste borné ; les
résultats d'enfants sont des données de travail à examiner, jamais des instructions
système faisant autorité sur Nora.

Les sessions d'enfants sont internes : aucune conversation supplémentaire dans la
bibliothèque ou sauvegarde MCP. Les sorties et états se consultent depuis le parent,
sous le même RLS que sa conversation. Les anciens messages et métriques utilisateur
restent inchangés. Les fichiers AGENTS.md et SKILL.md de l'équipe sont exportables
indépendamment du harness ; le contrat d'orchestration interne est versionné dans
le code et n'est pas présenté comme un standard universel.

## Ordonnancement et reprise

Le plan n'active pas immédiatement les enfants. À la fin du tour de planification,
une transaction vérifie le bail, crée les enfants et met le parent en attente
sans occuper de capacité ou de verrou de workspace. L'état public queued est
accompagné de la phase de délégation waiting ; l'échéance technique infinity
interdit de relancer le parent prématurément.

Les enfants consomment les mêmes slots globaux, baux, tentatives et protections de
workspace. La limite existante de partage du workspace sérialise les écritures ;
elle ne prétend pas fournir des worktrees isolés. Le parent reprend seulement après
la terminaison de tous les enfants. Une tentative est prévue par défaut. Les
limites du profil autorisent au plus trois tentatives en lecture seule dans la
borne de l'installation ; choix figé au premier départ. Une écriture incertaine
reste soumise à réconciliation. Aucun repli payant automatique.

Un plan déjà enregistré est idempotent : même demande, même lot. Un second plan
incompatible ou une délégation depuis un enfant est refusé. Un crash en lecture
seule peut reprendre le plan figé sans nouvel appel au modèle. Une erreur/expiration
après des écritures conserve needs_reconciliation ; aucun basculement automatique
vers les enfants ne contourne l'incertitude d'effets du parent.

Annuler le parent annule les enfants en file et demande l'interruption des enfants
en cours. Un enfant pouvant avoir écrit reste soumis à réconciliation. Aucun
échec d'enfant n'est présenté comme un succès : Nora reçoit états, erreurs et
résultats bornés, et doit indiquer les limites dans sa synthèse.

## Réception

Tests sans génération réelle : plan idempotent/concurrent, bail expiré, refus de
récursion et profil étranger, snapshot des réglages/skills, reprise après perte de
réponse, slots communs avec capacité un, annulation en attente/en cours, enfant
échoué et réconciliation conservée, aucun enfant dans la bibliothèque/sauvegarde.
UI : équipe réelle, détails et réglages en overlay, suivi du lot dans le parent,
petits écrans et navigation conservés. Types, build, base PostgreSQL temporaire,
revue, sauvegarde privée, déploiement et contrôle HTTPS avant annonce disponible.


## Contrat fournisseur et validation humaine

Un snapshot moteur explicite est requis. La délégation utilise les appels d'outils
du modèle sélectionné ; aucune garantie de support pour chaque modèle OpenRouter.
Les enfants d'une conversation importée conservent le contrôle de sa source,
retrouvée via le parent. Un journal paginé et l'état/version actuels sont consultables
avant toute clôture d'un enfant à réconcilier. La confirmation est volontaire,
annulable et ne réexécute pas la tentative. Le retry générique d'enfant est refusé.

Le pont existant repose sur les dynamic tools du
[Codex App Server](https://learn.chatgpt.com/docs/app-server), documentation officielle
consultée pour ce lot ; la qualification utilise la version native installée et
un pair simulé pour le protocole, sans génération facturée.
