# Suivi durable des tâches

Demande approuvée le 11 décembre : poursuivre un plan sur plusieurs messages.

## Contrat

Un plan possède un UUID propre et une révision CAS. Portée dérivée côté serveur :
compte + projet (accountId/id du projet) ou compte + conversation sans projet.
Plusieurs objectifs peuvent coexister ; créer un autre plan ne clôt pas le premier.
La coordinatrice retrouve le dernier plan actif, puis utilise son planId et sa
révision pour le poursuivre. Une autre conversation du même projet retrouve ce
plan. Les contributions de spécialistes restent associées aux missions et leurs
résultats ne terminent jamais automatiquement les tâches.

nora_plan_read liste les plans du contexte et relit un plan choisi, sans accepter
de compte ou conversation fournis par le modèle. Une mission contribue à un seul
plan ; un autre objectif est suivi par une autre demande.

nora_plan conserve ses anciens arguments ; planId facultatif permet de poursuivre
un plan explicite. Nouvelle création : revision0 et tâches pending sans résultat.
La révision est commune entre messages. Les tâches existantes conservent leurs
identifiants ; nouvelles tâches pending acceptées, retrait interdit (annuler avec
un résultat explicite). Amendement explicite des critères avec amend=true : tâche
modifiée remise à pending, historique antérieur conservé. Pas de limite de huit
tâches imposée au produit ; le corps HTTP et les budgets existants restent bornés.

Stockage local des plans d'exécution distinct du registre des objectifs projet.
Migration additive sans conversion implicite des anciens journaux. Les anciens
plans restent lisibles ; une poursuite adopte explicitement leur dernière version.
Chaque mise à jour conserve une révision immuable et un événement mission : les
bulles montrent leur contribution historique, jamais un état futur réécrit.
Le suivi commun s'ouvre depuis la conversation, résume terminé/en cours/bloqué,
montre critères et résultats actuels et permet de consulter les étapes précédentes.

## Erreurs et isolation

Verrou plan + CAS contre deux réponses concurrentes, bail/attempt/annulation et
coordinatrice vérifiés ; plan hors portée ou autre compte refusé. Pas de verrou
plan tenu pendant une action externe. Résultat identique et revision attendue
identique : reçu sans nouvelle révision ; ancien contenu après d'autres révisions
ne doit jamais revenir en arrière. Changement de projet n'élargit pas un ancien plan.
Réseau/UI : dernier état conservé avec erreur, réponse tardive ignorée après
changement de fil/profil ; historique distinct de l'état courant.

## Réception

Deux messages puis deux conversations d'un même projet suivent le même UUID ;
les bulles précédentes restent figées. Plusieurs plans indépendants, ajout et
annulation de tâches, CAS concurrent, bail expiré, profils A/B, relecture après
redémarrage, migration et lectures paginées testés en PostgreSQL temporaire. UI mobile et
desktop avec noms longs, critères/résultats, erreur réseau et recharge. Types,
format, build, unités, PostgreSQL, navigateur, auto-revue et publication réversible.
