# Auto-revue — suppression de la coupure de cinq minutes

La tentative Snake3D s'est arrêtée exactement après cinq minutes alors que le
travail continuait. NORA_MISSION_TIMEOUT_MS utilisait implicitement300000 et
Worker créait systématiquement son minuteur. Jérôme rejette cette limite.

## Modification

Défaut0, interprété comme absence de durée totale imposée. Aucune valeur explicite
n'était présente dans worker.env ni dans Environment du service déployé. Une durée
positive explicitement configurée reste utilisable, notamment par les essais
bornés ; négatifs, fractions et dépassements de la plage Node sont refusés.

Le worker ne crée aucun minuteur de fin quand la durée vaut0. Annulation, arrêt du
service, heartbeat, bail et clôture restent identiques. Les gardes sur les effets
inconnus, les transports/RPC, la concurrence et les tentatives sont conservés.
Aucun paramètre de coût fournisseur, clé, droit, modèle ou budget d'outils changé.
Pas de nouveau détecteur d'inactivité ni de promesse de reprise automatique.
Les missions déjà interrompues ne sont ni relancées ni déclarées réussies.

## Vérification

Six cas déterministes sans appel LLM : défaut/configuration, horloge virtuelle
avancée de quinze minutes avec travail encore actif et résultat conservé, durée
explicite de cinq minutes toujours efficace, annulation utilisateur, arrêt de
service et perte du bail. Cette dernière n'écrit aucune clôture hors autorité.
Aucune attente réelle de quinze minutes et aucune génération fournisseur.

Types/806 frontières, formatage et build44routes contrôlés. PostgreSQL temporaire
dédié :35 réussites, conteneur supprimé. Suite backend :183 tests,182 réussites et1 SQL optionnel ignoré. Pas de modification SQL, d'API ou d'interface visible.

Publication du worker uniquement sous verrou d'admission, après fin des exécutions
actives, avec conservation des missions en attente et de l'ancienne release.
Configuration effective vérifiée par chargement du module publié avec les mêmes
fichiers d'environnement ; aucun changement implicite de données ou de credentials.

Cette revue est une auto-revue. La présentation et l'automatisation du diagnostic
d'interruption restent un travail distinct : aucune protection d'action inconnue
n'a été désactivée pour masquer ce problème.

Preuve finale : [checks.json](../qualification/no-mission-deadline/checks.json).
