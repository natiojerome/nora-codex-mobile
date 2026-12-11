# Auto-revue — résultats, plan et équipe dans la conversation

## Résultat livré

Une bulle réunit maintenant progression, plan, réponse et équipe. Les contributions
s'ouvrent au clic sur la ligne de l'agent : portrait, nom, rôle, tâche et état.
La progression montre le nom et la tâche courante, limitée à deux lignes. Les
anciens objectifs longs restent complets dans leur détail ; leur première phrase
sert d'intitulé. Les nouveaux objectifs délégués sont bornés à200 caractères ;
les détails techniques passent dans context. Aucun rapport interne n'est supprimé.

La coordinatrice enregistre un objectif d'usage et ses tâches avant délégation,
puis renseigne ce qui est obtenu. Sa réponse principale parle de l'usage concret,
des résultats et des obstacles. Une contribution réussie n'achève pas à elle seule
une tâche du plan. Ce changement est indépendant du fournisseur de modèle.

## Contrat et stockage

nora_plan conserve un WorkPlan v1 dans les événements de la mission. Pas de nouvelle
table, migration ni écriture externe. Première version entièrement à faire ;
IDs, objectif, titres et critères figés ; états actualisables avec révision CAS.
Une fin ou un blocage exige un résultat renseigné. Le stockage verrouille la
mission et vérifie tentative/bail/annulation et absence de parent spécialiste.
Une répétition identique rend le plan courant sans nouvel événement, même après
réordonnancement JSONB. Les appels divergents concurrents produisent un conflit. Le plan est transmis
comme données non fiables dans le prompt de travail, jamais ajouté comme nouvelle
instruction prioritaire ; sa progression ne change pas les instructions système.

La lecture réutilise le contexte authentifié de la mission. La synthèse retrouve
le plan sauvegardé et dispose encore de nora_plan ; les spécialistes n'y accèdent
pas comme écrivains. Le refus PLAN_REQUIRED empêche de déléguer sans plan depuis
les outils applicatifs. Cela ne transforme pas le texte d'un critère en preuve
automatique : la coordinatrice doit toujours confronter le résultat au besoin.

Le plan est attaché à une demande de la conversation. Il complète les objectifs
projet existants ; aucune création ni clôture automatique du projet global n'est
annoncée. Les messages et plans historiques ne sont pas réécrits ou inventés.
Ce journal serveur ne constitue pas un nouveau service de sauvegarde MCP.

## Interface et examen du diff

Module UI conversation-work et feuille de style dédiée effectivement chargée par
le manifeste web. Cache et requêtes isolés par compte/fil, réponses tardives
rejetées, un appel actif par mission. Les trois dernières demandes déléguées sont
actualisées ; les autres contributions restent accessibles à la demande. Les
plans sans délégation sont lus depuis les événements, sans appel de contexte
supplémentaire ; une révision ancienne ne remplace jamais une plus récente.
La vue globale d'équipe expose aussi le plan sauvegardé quand il existe.

Les détails ouverts/fermés conservent leur état pendant l'actualisation. Le dialog
de réconciliation garde son CAS, sa vérification explicite et l'absence de rejeu.
Un arrêt n'est pas présenté comme une contribution réussie. Sans information
fraîche, le dernier état est marqué comme tel. Animations limitées à un point
d'activité, désactivées en mouvement réduit. Icônes/portraits gardent leur ratio.

La première vérification visuelle a révélé une feuille CSS non chargée : corrigée
avant la première publication. L'essai réel a ensuite révélé un objectif d'agent
trop long : limite de contrat et présentation compacte ajoutées. Pas de nouveau
framework, dépendance, permission fournisseur, changement de modèle global ou CI.

## Preuves

- Types,806 frontières, formatage et build44routes passent.
- Suite backend :177 tests,176 réussis,1 SQL optionnel ignoré. Après les derniers
  ajustements :13 tests ciblés repassés (plan, délégation, inventaire et relais).
- PostgreSQL temporaire dédié :35 réussis, conteneur supprimé ; CAS concurrent,
  idempotence, bail et persistance du plan inclus. Aucune base existante utilisée.
- Suite UI délégation :16 contrôles, zéro erreur JS, aucun appel modèle ;
  320/390/768/1440px, état d'activité et détail cliquable, focus/brouillon, retour,
  lectures tardives, compte expiré, conflits et clôture inconnue.
- Suite conversations complémentaire réussie. Deux attentes périmées (8 portraits)
  ont été actualisées à11, correspondant à Nora et aux10 spécialistes déjà livrés.
- [Essai réel](../qualification/chat-results/live-proof.json) sur le fil OpenRouter
  existant, Muse Ember1.1 :free. Plan initial avant délégation, deux tâches à faire ;
  plan final revision2, deux résultats renseignés. Léa réussit. Milo reçoit429 ;
  après inspection des effets locaux, clôture annulée sans rejeu, conservée dans
  l'historique. Nora reprend elle-même la seconde partie puis rend une réponse
  d'usage concrète, qui indique cette reprise. Aucun surcoût facturé observé.

Le succès réel n'est pas entièrement autonome : l'opérateur a réconcilié l'enfant
interrompu. Il qualifie la présentation et la distinction tâche/contribution,
pas une reprise universelle de tous les modèles après limitation fournisseur.
Les captures fixtures sont explicitement séparées des captures du compte réel.
Les erreurs502 observées pendant les bascules sont transitoires ; pas d'erreur JS
observée sur le parcours réel après rechargement. Anciennes releases conservées,
file verrouillée pendant les bascules et aucune génération active interrompue.

Cette revue est une auto-revue. Il reste à qualifier séparément les parcours
après envoi incertain et les vérifications physiques push/micro.

Session technique navigateur déconnectée après contrôle ; ses fichiers d'état
locaux et serveur supprimés, sans toucher les sessions personnelles. Révision
finale publiée chat-results-20261211-r4. La séparation du plan/données et des
instructions prioritaires a été revue et qualifiée par les contrôles ciblés,
sans nouvelle génération modèle après cet ajustement.
