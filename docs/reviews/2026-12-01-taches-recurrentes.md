# Tâches récurrentes — auto-revue

Périmètre : specs/TACHES-RECURRENTES.md. Auto-revue, pas une revue indépendante.

## Invariants et correctifs

- Horloge séparée du chat/LLM ; due + snapshot + échéance suivante transactionnels.
  Gates/verrous et IDs stables empêchent une seconde occurrence lors d'un crash
  ou avec plusieurs horloges. Outbox rejouée avec le même ID ; mission + lien
  d'occurrence dans la même transaction que le reçu existant.
- Le calendrier ignore une heure inexistante et choisit la première heure double.
  Cas mensuel : une échéance peut tomber dans le gap DST, il faut rechercher
  au-delà du mois suivant plutôt que bloquer le cycle entier.
- Les vieux runs en attente tournent par lots pour éviter qu'un fil occupé ne
  monopolise les vingt premières lignes et affame les autres tâches.
- Les modifications/suspensions invalident l'outbox non dispatchée. Un fil
  supprimé peut toujours être suspendu/archivé. Un changement de workspace ne
  migre pas une tâche implicitement : nouvel autre fil ou nouvelle définition.
- Le modèle choisi pour un run automatique reste celui de la mission et ne
  remplace pas le modèle enregistré pour la conversation.
- Écriture automatique exclue de cette tranche. Permissions readonly figées,
  session/projet/compte vérifiés avant mission, capacités/baux/quota communs.
  Les tâches automatiques reçoivent uniquement la lecture du catalogue de tâches.
- Script fermé, livré et borné à 1 000 entrées au premier niveau, sans noms,
  contenu de fichiers, parcours de lien, shell, réseau ou variable secrète.
  Bypass explicite du moteur et des réservations API, pas une fausse mission LLM.
- Résultat déterministe intégré à la reprise du contexte natif suivant via
  recoveryPending, ou historique initial restauré si aucun checkpoint.
  Le bouton de relance ordinaire n'apparaît pas sur les requêtes script ; le run
  se relance depuis la tâche, sans transformer le script en requête LLM.
- Contrats HTTP stricts et scope serveur, MCP stdio au profil fixé. Création par
  UUID, update CAS et réconciliation par lecture sur réponse perdue.
  Aucun bearer brut dans le frontend, les fichiers de skill ou les rapports.
- Overlays, brouillons, profil/navigation et réponses tardives protégés. Accès
  Réglages retiré de la grille du menu mobile car déjà présent dans son pied :
  la nouvelle entrée Tâches n'ajoute pas de scroll sur le petit écran qualifié.
  Test de corbeille synchronisé avec le retour URL après Escape, avant navigation.
- Notification locale par résultat non lu, pas de push promis. Tout marquer lu
  reste possible même au-delà des cinquante occurrences visibles.
- Déploiement d'exécuteurs refuse une horloge active ; rollback ancien refusé si
  des tâches/scripts existent. Nouvelle unité lecture seule, sans moteur LLM.

## Limites conservées

Une conversation existante reçoit les résultats ; pas de fil dédié créé
implicitement. Calendriers structurés, pas de cron libre. Cinquante tâches par
profil, vingt éléments par cycle, polling 15s ; ni garantie de démarrage à la
seconde ni rattrapage de toutes les dates manquées. Conservation SQL sans purge
automatique, cinquante dernières occurrences exposées par la vue/API de détail.
Les références de fil/workspace doivent être adaptées lors d'un changement
d'installation/harness. Un seul script livré, pas d'import de shell utilisateur.
Pas d'événements/webhooks, DAG, notifications push ou écriture automatique.
Aucun appel LLM réel qualifiant les nouvelles tâches agent : branche d'exécution
testée avec moteur synthétique ; le parcours réel de délégation du lot précédent
reste une preuve distincte. UI Chromium émulé, pas de téléphone physique.


## Correction révélée par le test déployé
L'horloge initialement exécutée en root refusait les fichiers de préférences
appartenant à nora-api (contrôle strict du propriétaire dans FilePersonas).
Aucune mission/modèle n'a été exécutée dans ces deux essais bloqués ; fixtures
retirées. Unité corrigée : User=nora-api, api.env et aucune capacité Unix.
Les droits/propriétaires des données privées restent stricts ; pas de contournement
du contrôle. L'horloge ne lance pas elle-même les exécuteurs natifs.


L'audit déployé a détecté /taches non servi en accès direct : matcher Caddy mis
à jour sans remplacer proxy/TLS/en-têtes, sauvegarde privée et validation avant
reload. Test ajouté liant les routes frontend au matcher du proxy ; les fixtures
de navigateur seules n'auraient pas vu cette divergence.

L'éditeur devient inerte pendant son enregistrement : aucun champ ne peut changer
pendant une réponse incertaine ; le brouillon reste lisible par FormData et
réapparaît intact après une erreur. Suite ciblée rejouée avec succès, puis assets
finaux servis comparés octet pour octet et /taches contrôlé directement.
