# Suivi durable — auto-revue du 11 décembre 2026

Revue effectuée par l’implémentatrice, sans revue indépendante revendiquée.

## Finalité et frontières

Plans d’exécution locaux par propriétaire + référence de projet ou conversation.
Ils ne remplacent pas les objectifs du MCP Projets. Migration 021 additive : deux
tables RLS et une liaison de mission ; aucun ancien journal réécrit. Portée
calculée depuis la session persistée, jamais depuis les paramètres du modèle.
Une mission contribue à un plan ; le contexte coordinatrice reprend sa dernière
version et nora_plan_read permet de choisir un autre objectif sur une nouvelle demande.

## Contrôles relus

Verrou coordinatrice/bail/attempt, verrou plan, révision CAS, reçu convergent et
révisions append-only par les permissions SQL. Retour historique séparé du plan
courant : seules les tâches modifiées sont dans l’étape de chat ; les comptes
JSONB sont comparés champ par champ, pas par l’ordre des clés. Les nouveaux
critères exigent un amendement avec remise à faire ; une nouvelle tâche ne reçoit
jamais de résultat anticipé. Annulation motivée au lieu d’un effacement. Aucun
passage automatique à terminé après retour d’agent ou fin d’une réponse.

Lecture API/gateway authentifiée et portée par profil, pagination des plans et de
l’historique, données échappées dans l’interface. Cache isolé et vidé au changement
de profil ; fenêtre fermée et anciennes réponses ignorées. Aucune nouvelle capacité
externe, aucun fournisseur modèle ni permission de mission modifiés.

## Qualification

Unités, types, format et build ; vraie base PostgreSQL temporaire dédiée pour
missions multiples, projet partagé, profils A/B, CAS concurrent, bail expiré,
contributions et historique après nouvelle instance du dépôt ; API authentifiée.
Trois suites UI : suivi aux quatre formats, délégation et reprise, sans génération.
Un ancien test MCP restait bloqué dans app.close après sa requête volontairement
interrompue, reproduit sans les nouvelles routes. Fermeture explicite des sockets
du serveur de test dans finally ; assertions métier inchangées. Ce correctif ne
modifie pas le serveur produit.

## Publication et limites

Sauvegardes SQL et configuration/état chiffrées hors machine, déchiffrement vérifié.
Bascule des releases avec porte d’admission et absence de mission en exécution,
anciens liens conservés ; migration additive conservable en retour arrière.
Réception HTTPS réelle vérifiée séparément dans les preuves de publication.
Anciens plans conservés dans les réponses ; pas de fusion/reconstruction automatique.
Leur mise à jour par la même mission adopte explicitement leur dernière révision.
Le comportement de tous les modèles n’est pas certifié ; aucun appel LLM réel
n’est exécuté pour cette qualification.
