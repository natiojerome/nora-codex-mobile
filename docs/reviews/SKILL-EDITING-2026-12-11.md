# Édition des skills — auto-revue du 11 décembre 2026

## Résultat

Personnalités déjà éditables : parcours conservés. Les skills personnels installés
et les 36 méthodes intégrées des spécialistes disposent maintenant d’un dialog de
modification. Enregistrement explicite, puis sauvegarde automatique du compte via
le service Bibliothèque existant. Les skills système fournis par leur paquet
restent en lecture seule. Aucun appel de modèle réel effectué.

## Implémentation et relecture

- Personnalisations des méthodes intégrées isolées par compte dans la clé réservée
  `$skills` du document des réglages d’équipe. Contrat interne v1 documenté dans
  la spécification ; aucune migration SQL ni migration implicite des fichiers.
- Versions, verrou transactionnel et reçus existants réutilisés ; résolution des
  instructions appliquée aux prochaines délégations. Missions déjà planifiées,
  identités, choix des skills et droits restent conservés.
- Édition des paquets natifs par le mécanisme d’archive/restauration existant :
  uniquement SKILL.md change, nom stable, validation YAML standard, ressources,
  activation et modes exécutables conservés. Empreinte du dossier et garde
  d’admission communes avec les runs ; publication atomique et reçu rejouable.
  Identifiant découvert obligatoire, pas de chemin arbitraire transmis au serveur.
- Exports MCP des méthodes effectives, restauration avec empreinte et reçus.
  L’aperçu permet de sélectionner un agent dont les méthodes doivent être
  restaurées ; l’exécution vérifie les contenus après restauration des dépendances.
  La sauvegarde ne rétablit aucun droit d’exécution supplémentaire.
- Dialog avec erreurs locales et brouillon conservé. Après résultat incertain,
  champs figés et réessai de la même opération. Après conflit connu, brouillon
  copiable et relecture demandée. Tous les skills intégrés, même non attribués,
  sont consultables et modifiables depuis la liste.

## Qualification

Contrôles de types, frontières, formatage et build exécutés sur nora-dev.
Suite complète : 167 tests réussis, 1 SQL optionnel ignoré. Dix tests ciblés
repassés après ajout des contrôles d’accès de la route d’édition native.
PostgreSQL : 35 tests sur un conteneur temporaire dédié, supprimé ensuite ;
notamment isolation A/B, conflit, reçu unique et restauration du contenu.
Tests natifs : conservation des ressources/modes, refus pendant un run, conflit,
réessai idempotent, nom immuable et YAML invalide. Tests de source Bibliothèque :
export fidèle et restauration skills avant agent.

Navigateur sur fixtures API réelles : enregistrement d’une méthode et relecture
après recharge, autre compte inchangé, conflit conservant le brouillon, édition
native avec accusé perdu et une seule opération. Parcours personnalités/profils
existants conservés. Formats 320/390/768/1440 px, captures petit écran et desktop
relues ; aucun débordement horizontal ni erreur JavaScript.

Sauvegardes compte/configuration/fichiers et dump PostgreSQL chiffrés avant
publication ; lisibilité vérifiée, sans revendiquer une restauration intégrale.
Anciennes releases conservées pour retour arrière. Qualification HTTPS et état
MCP consignés dans les preuves après publication. Cette revue est une auto-revue.

## Limites assumées

Le bouton Enregistrer est nécessaire : pas de persistance à chaque frappe et pas
de promesse de conserver un brouillon après fermeture de son dialog. La copie
MCP exige une connexion Bibliothèque fonctionnelle ; l’état Saved est distinct
de l’enregistrement local. Les skills système se mettent à jour via leur paquet.
Les limites déjà utilisées par les paquets natifs s’appliquent à leur édition.
Aucun budget ni essai LLM réel, aucune modification de fournisseur ou de permission.

## Publication vérifiée

Release `skill-editing-20261211` : API, worker, passerelle web, broker et assets,
sous le verrou commun file/voix ; aucune mission active/en attente au remplacement.
Quatre services actifs après redémarrage, aucune migration SQL. Sur le compte réel :
36 méthodes, éditeur mobile visible avec instructions et bouton Enregistrer,
absence de débordement ; route de modification refusant une version obsolète
(409, version inchangée), skills système explicitement non éditables. Bibliothèque
MCP à l’état `saved`. Aucune instruction réelle modifiée pour ces vérifications.
Un 502 de polling Notifications pendant le redémarrage et le 409 de test sont
attendus ; aucune erreur JavaScript du parcours après rechargement.

[Preuves techniques](../qualification/skill-editing/checks.json),
[vérification HTTPS](../qualification/skill-editing/live.json),
[capture mobile réelle](../qualification/skill-editing/live-editor-390.png).
