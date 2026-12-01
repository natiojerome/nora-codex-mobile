# Audit fonctionnel et stabilisation — 1 décembre 2026

## Périmètre
Point de référence sur les fonctionnalités réellement présentes, revue ciblée du
code (contrats, profils, reprises, synchronisation, fournisseurs, UI et installation).
Conserver Onde et les données. Ne pas développer agents, routines ou nouveaux MCP
dans ce lot. Les vérifications modèle payantes et le provisioning d'une nouvelle VM
ne font pas partie de cette autorisation de qualification.

## Défauts et critères de réception
1. Édition concurrente de prompts dans deux onglets partageant localStorage :
   envoyer la révision vue à l'ouverture, jamais la révision d'un cache modifié
   ensuite par un autre onglet. Conflit serveur visible et texte local récupérable ;
   suppression depuis l'éditeur avec la même protection. Tester un vrai cache partagé.
   Bloquer aussi les doubles soumissions pendant l'enregistrement d'un formulaire,
   y compris si la première réponse réseau est perdue ; feedback aria-busy/bouton.
2. Une erreur enroll d'un profil ne doit empêcher ni l'inscription des autres
   profils ni la publication des échanges déjà en attente. Rapport d'erreurs sans
   données privées. La découverte globale peut échouer mais le publisher doit
   quand même tourner. Conserver les horloges/reprises par compte.
3. Vérifications indépendantes des fournisseurs parallèles et requêtes identiques
   simultanées regroupées ; cache lié à l'empreinte de la clé. Une nouvelle clé ne
   bénéficie jamais du résultat positif de l'ancienne. Tests avec transport simulé.
4. Pas de polling de statut de sauvegarde dans un document masqué. Réactivation au
   retour visible, sans changer l'intervalle de fraîcheur normal.
5. Les nouvelles instructions AGENTS.md ne prescrivent pas toujours la lecture seule
   alors que le mode effectif est configurable. Ne pas réécrire les fichiers existants
   ou les instructions personnalisées. Corriger les libellés de préférences serveur
   et retirer un ancien bloc de rendu inaccessible.
6. Installation neuve : créer le dossier privé des personnalités avec le compte API
   et autoriser son écriture dans l'unité protégée, comme le déploiement incrémental.
   Tester la primitive de provision sans lancer l'installateur sur la machine active.

7. Snapshot de personnalité pendant l'envoi : ne pas emprunter une deuxième
   connexion SQL au milieu de la transaction d'envoi. Réutiliser sa connexion
   pour choisir le profil des fichiers. Deux demandes doivent réussir même avec
   un pool limité à une connexion ; idempotence et isolation inchangées.

## Validation et livraison
Reproductions puis corrections ciblées, types/frontières/format/build/backend,
PostgreSQL temporaire, suites UI produit et vérification native sans modèle si le
broker change. Auto-revue du diff ; sauvegarde, services inactifs avant déploiement,
contrôle HTTPS sans mutation des données réelles, commit et push.
Plan actuel remis à jour, fonctionnalités partielles explicites. Une revue ciblée
et des tests synthétiques ne prouvent ni absence universelle de bugs ni aptitude à
une charge multi-utilisateur ou installation complète sur VM vierge.
