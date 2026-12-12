# Snake 3D — changement de modèle : diagnostic et auto-revue

Revue par l’implémentatrice ; aucune revue indépendante revendiquée.

## État observé

Conversation77e00347-be6b-4e4b-92a5-7d882a80fc09. Les réponses ChatGPT
gpt-6.1-sol ont réussi ; la demande1eb3948f-7dc9-4f81-8ca2-781edc89a55c,
« de quels outils locaux disposent tu ? », sélectionne ensuite OpenRouter
meta/muse-ember-1.1:free. Deux tentatives échouées le11décembre18:56UTC.
Le journal applicatif disait ENGINE_FAILED et l’écran ne donnait pas la cause.

Lecture ciblée en lecture seule du rollout natif : première erreur429,
response_too_many_failed_attempts/http_status_code429 ; seconde erreur400,
metadata.provider_error_code=invalid_reasoning_replay. Le fil OpenRouter est
forké du fil natif01a264f6-dce0-7ca2-86b6-c99bf079979e, dont les métadonnées
indiquent model_provider=openai. Le code confirme thread/fork pour changer de
fournisseur, et thread/resume pour changer de modèle au même fournisseur.
Le rejeu a donc transporté un état natif plutôt qu’un historique portable.
Les messages applicatifs et les fichiers du projet sont conservés.

## Correction

Changement de fournisseur OU modèle connu : thread/start, restauration des
échanges visibles autorisés par la source existante. Aucun déplacement de fichiers,
aucun raisonnement opaque transféré. Même configuration : reprise native existante.
Sans source portable, refus explicite. Rejet chiffré reconnu : checkpoint marqué
recoveryPending avant échec, prochain Reprendre autorisé reconstruit un fil propre.
Les effets externes inconnus conservent leurs contrôles et aucune génération n’est
relancée par l’opération de maintenance.

Classification des métadonnées camelCase/snake_case et du code exact encapsulé
invalid_reasoning_replay ; une simple phrase contenant429 ne devient pas un statut.
Journal applicatif : code diagnostique seulement, aucune réponse brute fournisseur.
Messages lisibles pour limitation, authentification, contexte ou état incompatible.
Le modèle choisi, les défauts, permissions, outils et budgets sont conservés.

La [documentation officielle](https://developers.openai.com/api/docs/guides/reasoning#preserve-reasoning-without-stored-responses)
décrit les éléments de raisonnement chiffrés rejouables. Elle ne garantit pas une
interopérabilité des états entre fournisseurs ; le rejet présent est prouvé par
le journal du fournisseur, pas déduit de cette documentation.

## Preuves et limites

Tests natifs simulés pour changement fournisseur/modèle, même configuration,
absence d’historique, rejet puis reprise propre. Suite générale202réussites,
1SQL optionnel ignoré ;38tests PostgreSQL dédiés ; UI reprise/changement de modèle.
Contrôles types/format/build et relecture du diff. Backups SQL/état chiffrés hors
machine avant/après, déchiffrement vérifié ; ancienne release conservée.
Réception HTTPS réelle en lecture seule, sans clic Reprendre et sans génération.
La capacité du fournisseur gratuit et sa limite429 restent externes à Nora.
Pas de promesse de réponse réussie ni de test LLM réel réalisé pour ce lot.
