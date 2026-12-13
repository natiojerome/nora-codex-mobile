# Entretien des moteurs Codex

Contrat : ../specs/ENGINE-UPDATES.md. Implémentation partagée :
`scripts/codex-update{,-core}.mjs` ; unités dans `deploy/systemd`.
Ce lot ajoute une maintenance ciblée à des installations existantes, pas un
installateur universel. Aucun changement de modèle choisi ni migration métier.

## Installation et configuration

Exécuter avec root, Node compatible parseEnv et npm officiels. Copier les deux
scripts dans `/opt/nora/codex-maintenance`, propriété root et non modifiables
par les utilisateurs. Préparer `/opt/nora/codex-managed/versions` et
`/var/lib/nora/codex-updates` (état privé 0700). Installer chaque paquet stable
`@openai/codex@VERSION` dans son propre préfixe de versions avec npm
`--ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org`.
Conserver les installations originales. Le lien stable `codex-managed/codex`
pointe initialement vers le vrai launcher existant ; remplacer atomiquement
l'entrée CLI système par un lien vers ce lien stable. Sauvegarder la cible
initiale et les identifiants de processus avant opération.

Configuration privée root0600 `/etc/nora/codex-updates.json`, format1 :
`kind` classic ou mobile, `node` et `npm` chemins exécutables absolus,
`modulesDirectory` répertoire déployé contenant pg, `environmentFile` fichier
privé contenant NORA_DATABASE_URL. Classic utilise aussi NORA_COOKIE_SECRET
pour une lecture locale authentifiée du catalogue (port4181).
Mobile ajoute `qualificationDirectory` et `sandboxProbe` : snapshot immuable du
script `qualify-engine-sandbox.mjs`, de dist et des dépendances correspondantes.
Les credentials ne sont ni copiés dans la qualification, ni dans ce dépôt.
Le profil AppArmor natif doit déjà être installé et qualifié sur cet hôte.

Remplacer @NODE@ dans le modèle service, installer service et timer dans
`/etc/systemd/system`, puis `systemctl daemon-reload` et
`systemctl enable --now nora-codex-update.timer`.
Le service doit être lancé par son unité : le verrou flock fait partie du contrat.
Les chemins de déploiement sont des paramètres opérationnels privés, pas un
format de contenu portable. Tester l'absence de travail et les politiques de
l'hôte avant d'autoriser une première activation.

## Exploitation et reprise

`systemctl status nora-codex-update.timer` et
`journalctl -u nora-codex-update.service` : journal technique sans credentials.
L'état root `/var/lib/nora/codex-updates/state.json` conserve versions,
qualification, empreintes et résultat. Lire uniquement les champs nécessaires.
`pending_idle` signifie report normal ; aucun délai ne force une bascule.
`applied` puis `up_to_date` signifient moteur activé.
`failed_validation`, `rolled_back` ou `rejected_candidate` bloquent cette version :
corriger la cause et examiner les preuves avant de retirer failedVersion.
`uncertain` impose réconciliation ; ExecStopPost tente le retour arrière sous
la même garde d'admission. Aucun restart de récupération quand la garde manque.
Ne jamais modifier le lien ou redémarrer le moteur manuellement pendant un travail.

Téléchargement et qualification hors garde ; pause courte de l'admission du
worker uniquement à zéro mission. Les jobs restent persistés. Ancien binaire et
version précédente conservés ; nettoyage limité aux versions gérées inutilisées.
Désactiver le timer empêche les prochaines échéances sans tuer une maintenance
ni une mission. Les mises à jour de l'application Nora restent un autre chantier.

## Limites

Les sondes ne prouvent pas la qualité de génération d'un modèle : zéro appel LLM.
Le catalogue doit annoncer GPT-6.3 Astra après activation. Une évolution de
protocole, de packaging ou d'AppArmor peut rejeter un candidat et demander une
intervention ; aucune réduction automatique des protections. Les abonnements
ou déploiements progressifs du fournisseur restent indépendants de ce mécanisme.

Cadence ajustée à la demande de Jérôme : recherche des versions une fois par
jour (24 heures depuis le dernier contrôle réussi). Le réexamen chaque minute
sert uniquement à activer un candidat déjà préparé dès que le moteur est libre.
