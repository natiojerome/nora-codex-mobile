# Administration locale par MCP — contrat v1

Demande explicite du 13 décembre : de vrais MCP greffés sur Caddy, UFW et tâches
récurrentes, utilisables uniformément par le harness et les modèles pour modifier.
L’affichage de modules non raccordés ne satisfait pas ce besoin.

Plan : (1) protocole et journal transactionnel communs, (2) pilotes typés réels,
(3) service privilégié privé et clients MCP stdio standards, (4) catalogue/grants
harness et états UI réels, (5) qualification isolée des mutations/retours arrière,
puis publication réversible. Aucun appel de modèle réel ou achat implicite.

Chaque MCP expose admin_read, admin_plan, admin_apply, admin_operation_get et
admin_rollback. Plan : expectedRevision + change typé. Application : operationId
UUID stable + expectedRevision + change. Retour arrière : nouvel operationId,
targetOperationId, expectedRevision courant. L’UUID métier ne dépend pas du moteur.
Lecture, plan et résultat sont des données ; les descriptions ne valent pas droits.

Le service natif est seul propriétaire du journal et des mutations. Socket Unix
privé, token en fichier privé et principal figé côté serveur, profil opérateur
explicite. Les modèles ne reçoivent ni token ni chemin secret. Le harness passe
par le vrai SDK MCP ; autres clients autorisés peuvent lancer le même stdio.
Aucun chemin, commande, URL admin ou shell libre dans les paramètres des outils.
Mode read-only : lectures/plans seulement, contrôlé à nouveau avant appel.
Les services caddy/ufw/automations sont sélectionnables pour les spécialistes ;
les droits existants ne sont pas élargis implicitement.

Journal fsync avant effet, état antérieur privé et état cible, sérialisation des
opérations par ressource/principal et serveur Unix singleton. CAS contrôlé sous
verrou ; refus du rejeu divergent, même UUID rejoué sans deuxième effet. Une
réponse perdue se réconcilie par lecture de l’état observé : état avant -> non
appliqué, cible -> réussi, autre -> issue inconnue qui bloque les écritures. Pas
de nouvelle application automatique après une issue inconnue. Retour arrière
seulement si l’état courant correspond encore à celui produit par l’opération ;
refus d’écraser une modification ultérieure. Aucun secret/config brute en sortie.

Caddy : CRUD de sites reverse_proxy gérés par UUID et hostname exact, backend
127.0.0.1 sur ports applicatifs autorisés par politique opérateur. Refus de
remplacer un domaine existant non géré et des ports admin/SSH/base de données.
Fichiers dédiés importés au démarrage, routes runtime conservées hors de la cible,
ETag/If-Match natif pour les courses avec d’autres opérateurs. État runtime et
persistance vérifiés ; domaine/DNS/certificat ne sont pas déclarés opérationnels
par une simple écriture de route. API admin isolée sur socket privé pour éviter
le contournement par les processus des modèles. Migration de transport avec
sauvegarde, contrôle des routes et HTTPS, restauration si échec.

UFW : CRUD de règles entrantes gérées par UUID/commentaire, décision allow/deny,
port exact, tcp/udp et source CIDR/any. Interdiction de reset, disable, changement
de politique par défaut, commandes libres, adoption/suppression de règles non
gérées et opérations sur ports protégés (SSH et accès admin). Les ports/plages
explicites déjà déclarés hors du service sont réservés et exposés comme limites
en lecture ; un autre UUID ne peut pas adopter un port déjà géré. Les changements
d’action d’une même règle se font en place, les changements de tuple préservent
l’ancienne restriction jusqu’à présence de la nouvelle. Relire UFW réel,
vérifier les règles actives/configurées. Aucun remplacement global des fichiers.

Tâches récurrentes : mêmes commandes MCP pour définitions versionnées, via API
métier existante et profil figé ; conserver les outils métier existants. La
restauration concerne la définition, pas les travaux ou communications déjà partis.
Annuler une création revient à l’archiver, sans effacer historique/réceptions.
Pas de promesse d’annuler un effet externe déclenché par une occurrence.

Réception : SDK stdio et transport privé réels, tests CAS/concurrence/rejeu,
crash avant/après effet/état mixte, rollback et divergence, profil étranger, mode
lecture seule, schema changé, injection/paths/ports/domaines/règles non gérés.
Mutations Caddy et UFW dans environnement isolé sans toucher accès existants ;
API tâches sur PostgreSQL temporaire. Vérification du raccordement en production
par lectures/plan seulement, empreintes des configurations/règles/connexions,
sauvegardes chiffrées, contrôles ordinaires, auto-revue et preuves.
