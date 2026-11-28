# Auto-revue — création/import de skills

## Périmètre

Lot 3, pas de changement d’univers graphique. Port SkillPackages et adaptateur filesystem
séparés du catalogue natif ; API privée/Unix et passerelle propriétaire. YAML 2.9.1 épinglé
pour le vrai format standard ; aucun SDK de création propriétaire ni appel LLM.
Fichiers locaux seulement ; pas d’import Git/URL/ZIP, édition ou suppression.

## Code et erreurs

- Manifest borné, base64 canonique et bytes conservés. SKILL.md UTF-8, YAML borné, champs
  standards, nom/description/corps contrôlés. Chemins cachés, traversal, doublons de casse,
  collisions fichier/dossier et symlinks refusés ; ressources jamais exécutées.
- Destination décidée par le serveur, projet dédié avec marqueur obligatoire. Pour le
  parent global créé par Codex, une écriture groupe n’est acceptée que sous un CODEX_HOME
  privé 0700 appartenant au même propriétaire ; aucun chmod de contenu existant implicite.
- Validation séparée de l’aperçu et répétée à l’installation. Digest lie fichiers, portée
  et workspace ; refus d’un nom déjà découvert ou d’un dossier existant. Catalogue tronqué
  refusé car il ne permet pas d’exclure un nom existant dans toutes les portées.
- Garde de mutation moteur réutilisée (file au repos). Reçu privé 0600, operationId validé,
  révision de contenu et inode de la réservation ; aucun remplacement de fichiers.
  Ressources puis SKILL.md, droits explicites malgré umask 0077, relecture native par ID.
- Reprise de fichiers manquants seulement dans une réservation identifiée et si chaque
  fichier présent correspond exactement au manifest. Une modification manuelle ou un
  élément inattendu bloque la reprise ; aucune suppression de contenu en secours.
- Une panne de découverte après écriture = OUTCOME_UNKNOWN. UI conserve le même ID et les
  fichiers confirmés dans sessionStorage pour vérifier après reload. Déconnexion efface
  cet état ; fermeture/navigation retire l’overlay et le contenu de la mémoire active.
- Erreurs de validation contrôlées transmises à travers Unix, sans chemins ou diagnostics
  bruts. Double soumission bloquée ; réponse tardive ne rouvre pas l’overlay.
- FAB et overlays communs réutilisés. Textes/Markdown importés échappés, aucune insertion
  de HTML actif. Portée explicite, projet disponible depuis un fil projet seulement.

## Déploiement

Les dépendances de production sont préparées depuis le lockfile dans un cache versionné
par SHA256, sous verrou, avant les changements de services. npm ci omet dev et scripts,
les anciens node_modules restent intacts pour le rollback. Broker/gateway/runtime
utilisent le helper commun. Installation initiale complète : toujours lot 11.
Le broker privé reçoit CAP_DAC_OVERRIDE pour créer des dossiers sous CODEX_HOME privé
appartenant au moteur ; ReadWritePaths reste inchangé et les UID/profils du moteur
restent en lecture seule. Aucun droit supplémentaire donné au modèle.

## Limites assumées

Un crash entre mkdir de la réservation et journalisation de son inode peut demander
une vérification opérateur : aucun dossier non identifié n’est adopté automatiquement.
Une intention journalisée dont la cible est absente peut être reprise sans écrasement.
Pas de garantie de verrou distribué contre un opérateur root modifiant ces mêmes fichiers
pendant l’installation ; les écritures normales de Nora sont sérialisées dans le broker.
Une validation structurelle ne certifie pas les instructions, dépendances ou scripts.
Le test de découverte ne prouve pas qu’un LLM a suivi le skill. Auto-revue, pas de revue
indépendante revendiquée.

## Réception

34 tests backend réussis et 13 PostgreSQL isolés. Dix suites UI réussies ; Skills et
création/import rejoués après intégration au FAB commun. Modèle natif qualifié pour
la découverte sans génération, import de dossier et ressources relatives vérifié en UI.
Contrôle du broker déployé réussi : installation temporaire, relecture, permissions et
répétition, puis suppression de ce seul workspace et du reçu synthétique.
Passerelle/statiques publiés, preview HTTPS vérifié sans cliquer Installer, aucune
mutation utilisateur ni génération, session QA révoquée. Captures réelles relues.
