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
Aucun modèle réel ni dépense. Deux suites UI SDK passent aux quatre formats ;
sélections groupées/individuelles, pagination, filtres, erreurs et profils couverts.
Le contrôle HTTPS initial lisait le compteur avant la fin du chargement ; attente
explicite du compteur réel puis rejeu réussi aux quatre formats. Seul le processus web instancie ce registre : le
worker utilise le broker et ne nécessite pas de modification ni redémarrage.


Publié par nouvelle release web et échange des liens statiques, ancienne release
conservée. Aucun changement de dépendance ni redémarrage du worker/API.
170 outils sélectionnés sur les12 services du compte hors WhatsApp, y compris
52 Facturation ; credentials inchangés et les deux connexions WhatsApp comparées
identiques. Le worker réel récupère180 outils (dont10 WhatsApp déjà sélectionnés),
110 en lecture seule. Codex natif accepte les180 schémas dans un HOME isolé et un
thread éphémère, sans turn/start : aucune génération ni mutation fournisseur.
Cela ne qualifie pas les limites éventuelles de chaque fournisseur de modèle.

HTTPS réel320/390/768/1440 :52 outils Facturation cochés, aucune erreur JavaScript
ou débordement ; image320 relue. Sessions techniques révoquées. Sauvegardes privées
chiffrées avant/après hors nora-dev intégralement relues. PostgreSQL temporaire et
artefacts dédiés de qualification supprimés. Statuts fournisseurs relus via broker :
GitHub configuré/actif ; Hetzner et OVH non configurés en attente de saisie privée.
Leurs outils sont sélectionnés mais leurs opérations restent refusées sans accès.
