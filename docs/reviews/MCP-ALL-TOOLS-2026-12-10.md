# Tous les outils MCP — auto-revue du 10 décembre 2026

Revue par l’agent ayant implémenté, pas une revue indépendante.
Contrat : ../specs/MCP-ALL-TOOLS.md. Retrait du plafond global32 ; validation HTTP
et stockage alignés sur les300 outils déjà découverts par serveur. Le PATCH accepte
512Kio pour les noms/empreintes des300 autorisations ; aucun changement d’identité,
de transport fournisseur ou de permission implicite des autres profils.

Test ciblé :246 outils sélectionnés sur deux connexions, persistés/rechargés,
alias uniques,242 disponibles en lecture seule et appel SDK synthétique reçu.
Les droits inconnus restent classés écriture ; contrôles de portée/projet, empreinte,
CAS, annulation et reçus incertains inchangés. La limite de découverte reste300.
Les politiques lecture seule restent restrictives même après sélection de tout.

Types/770 frontières, format, build44routes et suite155 tests (154 réussis,
1 PostgreSQL optionnel ignoré) passent sur nora-dev. La suite PostgreSQL dédiée
sur nora-tests passe35 tests ; conteneur temporaire sans réseau externe supprimé.
Aucun modèle réel ni dépense. Vérification UI, publication et catalogue réel à
consigner après qualification. Seul le processus web instancie ce registre : le
worker utilise le broker et ne nécessite pas de modification ni redémarrage.
