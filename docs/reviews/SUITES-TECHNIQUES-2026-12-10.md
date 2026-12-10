# Suites de la revue technique — 10 décembre 2026

Instruction : traiter les suites utiles sans sur-optimiser. Aucun découpage de
`main.ts`/`remote-data.ts`, aucune factorisation d’OpenBao, aucun cache ajouté,
aucun changement de design. Auto-revue, pas de revue indépendante.
[Contrat](../specs/SUITES-REVUE-TECHNIQUE-2026-12-10.md).

## Livré : reprise des éditions du coffre

Les outils `vault_update` et le pont HTTP privé acceptent `operationId`, un UUID
stable pour une tentative et son rejeu. Il sert de version chiffrée avant commit
SQL. Après commit, un rejeu identique rend la même version sans nouvelle révision.
Une autre valeur, métadonnée ou réutilisation pour une édition suivante est refusée.
La comparaison CAS ne transforme plus une différence certaine en panne503 :409
explicite, sans révéler les valeurs.

Le formulaire privé transmet cet UUID et le conserve après erreur tant qu’il reste
ouvert. Le domaine et le client Vault le transmettent ; une réauthentification
valide reste exigée. Le navigateur ne sauvegarde aucune valeur privée.

Qualifications sur PostgreSQL/OpenBao réels isolés : rollback injecté après
écriture, reprise sur un seul UUID chiffré, réponse perdue après commit, mise à jour
avec valeurs et métadonnées seules, contenu différent refusé, ancienne opération
refusée après une nouvelle édition, accès intercompte refusé. Protocoles MCP et
HTTP privé exercés. Navigateur320/390/768/1440 : modification appliquée avec
acquittement perdu, valeurs préservées, même UUID au second clic, copie et suppression.

Limites explicites : les anciens clients sans UUID restent compatibles avec leur
comportement antérieur. Annuler/recharger le formulaire démarre une nouvelle
tentative. Ce changement n’est ni un journal universel ni une purge des anciennes
écritures abandonnées. Aucun nettoyage de secrets existants effectué.

## Couverture serveur complétée

Les suites existantes utilisent désormais aussi un chemin de fixture strictement
borné sous `/run/nora-services-qa`, avec conteneur, base et socket contrôlés. Les
chemins historiques restent compatibles. Aucun test ne cible une base existante.

| Service | Qualification réalisée |
| --- | --- |
| Memory |128contrôles : protocole MCP réel, comptes A/B, cycle de vie, pagination, restauration SQL.|
| Projects |107contrôles : isolation, concurrence de versions, archivage conservant les données, exports et restauration SQL.|
| Conversations |57contrôles : comptes A/B, concurrence, baux expirés, restauration isolée.|
| Portail |121contrôles HTTP/SQL : bootstrap, authentification, sessions, CSRF, clés/droits, réinitialisation et isolation ; test BFF Wallets passé aussi.|
| Mail |3tests : MIME/Unicode/PJ, OAuth Gmail PKCE et refresh simulés, extraction PDF/DOCX et téléchargement des formats inconnus.|

Les292contrôles des trois premiers services n’ajoutent aucun outil métier.
Le parcours HTTP de réinitialisation du portail utilise un jeton émis par la
fixture SQL. Le script opérateur de récupération n’a pas été requalifié ici.
Les connexions IMAP/SMTP réelles, un consentement OAuth réel et l’OCR sur images
ne sont pas déclarés requalifiés. Aucun e-mail ni fournisseur réel appelé.

## Application et publication

- Types, formatage, build et770frontières d’imports contrôlés.
-154tests applicatifs :153réussis et1SQLoptionnel ignoré ; suite dédiée35réussis.
- Parcours privé ciblé passé aux quatre formats ; matrice45suites de la revue
  précédente conservée comme preuve historique, pas relancée intégralement.
- Types Vault/Memory/Projects/Conversations/Portail et336frontières MCP contrôlés.
- Sauvegardes chiffrées app/MCP copiées et relues hors hôte avant publication.
- Vault puis passerelle/assets publiés. Aucun changement de migration, worker,
  politique de sandbox ou donnée de compte. Horloge restaurée.

## Disque du serveur de tests

Diagnostic : environ17Go dans les projets et14Go sous`/var/lib`, principalement
observations de trading, données de recherche et stockage des conteneurs.
Ces données et les volumes ont été conservés.

Seuls les paquets APT téléchargés et index de dépôts régénérables ont été nettoyés :
environ317Mo récupérés, espace disponible passé de512à829Mo. Le disque reste à98% :
**alerte de capacité maintenue**, pas de résolution durable revendiquée.
Prévoir une extension autorisée ou une politique de rétention avec les projets
concernés ; pas de purge générale Docker ni de suppression d’observations.

## Limites restantes

Les tests physiques de microphone/push et les fournisseurs Mail réels restent
séparés de ces qualifications synthétiques. Les optimisations structurelles et les
mesures de gros volumes sont différées selon l’instruction de ne pas sur-optimiser.
La revue UX précédente reste un rapport uniquement.

[Preuves synthétiques](../../output/qualification/review-followup-2026-12-10/).
