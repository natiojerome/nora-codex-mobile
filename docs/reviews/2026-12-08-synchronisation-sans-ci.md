# Synchronisation sans CI GitHub — auto-revue

Demande : GitHub pour synchroniser le dépôt ; tests d’installation sur un petit
serveur Hetzner temporaire supprimé après les essais.

Changements : suppression des deux workflows (push/PR et matrice native manuelle),
consignes alignées dans AGENTS.md, CADRAGE.md, README et QUALIFICATION ; retrait de
l’entrée CI de la structure. Aucun code applicatif ni script d’installation modifié.

Vérification : diff relu, absence de workflow actif et git diff --check.
Les suites applicatives ne sont pas rejouées pour ce changement documentaire et
de configuration. Aucun essai Hetzner effectué ; aucun correctif revendiqué pour
l’échec conversation/projet de l’audit. Les preuves historiques sont conservées.
