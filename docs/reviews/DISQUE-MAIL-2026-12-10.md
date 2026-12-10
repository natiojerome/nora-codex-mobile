# Disque de nora-tests et qualification Mail réelle — 10 décembre 2026

## État

Mail qualifié ; correctifs OCR et Gmail publiés. Capacité disque rétablie après
suppression explicitement demandée des deux premiers éléments de l’inventaire.
Extension refusée ; aucun achat ni déplacement d’archives effectué. Auto-revue, aucune modification visuelle ou refonte.

## Disque : actions réalisées sans perte de données

Le disque de 40 Go était à 99 %, environ 500 Mio disponibles. L’analyse a identifié
principalement des observations de marché et données de recherche d’autres projets.
Ces données, leurs sauvegardes, tous les conteneurs et volumes ont été conservés.

108 objets image Docker intermédiaires, anciens et sans conteneur associé ont été
exportés hors hôte dans une archive chiffrée. L’archive a été relue intégralement :
331 blobs vérifiés par SHA-256, toutes les images sélectionnées présentes. Une image
a été effectivement supprimée puis restaurée, identité préservée, avant nettoyage.
Les références et usages ont été relus avant chaque retrait, sans forçage, sans
purge de volumes et en conservant les images portant un tag.

Environ 1 Go de stockage a été récupéré par cette opération. Les deux caches binaires
APT régénérables sont désactivés pour éviter leur recréation (~114 Mio) ; listes de
paquets, mises à jour quotidiennes et correctifs de sécurité restent actifs.
Après suppression de l’image GreenMail téléchargée uniquement pour les essais :
environ 1,6 Gio disponibles,96 % utilisés. Le bot déjà en marche n’a pas été redémarré.

**La marge reste insuffisante pour clore l’alerte de capacité.** Proposition concrète :
volume 20 Go sur le serveur actuel, sous plafond 1,50 €/mois, puis copie vérifiée
et déplacement des seules archives froides, chemins conservés. Une partie du dossier
d’observations est encore récente : ne pas déplacer tout ce dossier aveuglément.
Inventaire Hetzner actualisé le 10décembre ; serveur 40 Go, aucun volume attaché.
Demande de décision affichée dans Nora et notification/rappel unique WhatsApp.
Le silence n’autorise ni achat ni déplacement.

Les [volumes Hetzner](https://www.hetzner.com/cloud/block-storage/) sont un stockage
supplémentaire : ils n’agrandissent pas automatiquement le système de fichiers racine.
Le plafond proposé est une limite d’achat, pas une affirmation de tarif fournisseur.

## Mail : essais sur les comptes existants

Sous l’identité du propriétaire existant, secrets résolus uniquement côté serveur :

- Trois comptes IMAP/SMTP : authentifications IMAP et SMTP réelles, TLS de production,
  accès aux dossiers vérifié. Aucun message personnel lu.
- Gmail : renouvellement OAuth réel et profil/dossiers vérifiés,29 dossiers. Aucun
  nouveau consentement ni changement de clé, compte ou signature.
- Le premier essai Gmail utilisait une configuration de test incomplète. Le script
  a été corrigé pour charger l’environnement effectif du service ; ce n’était pas
  une panne du compte Google. Aucun secret n’a été affiché.
- Un seul message de test Nora→Nora, via SDK MCP standard en HTTPS : brouillon,
  identité et signature existantes, SMTP accepté puis réception IMAP vérifiée par
  Message-ID et contenu synthétique. Aucun destinataire tiers. Le rejeu avec le
  même UUID d’envoi a confirmé qu’aucun second message n’était émis.

Le message reçu et son reçu d’envoi sont conservés comme preuve de livraison.
Les scripts réutilisent leurs identifiants pour réconcilier une réponse incertaine ;
ils ne recréent pas un envoi sur la base d’un résultat inconnu.

## Mail : essais métier isolés

58 contrôles de la suite existante réussis avec PostgreSQL, OpenBao et GreenMail
réels : signatures ajoutées une seule fois, PJ exactes, Bcc, isolation A/B,
concurrence, versions, rejet, envoi incertain et réponse perdue réconciliée sans renvoi.
GreenMail 2.1.15 est épinglé par empreinte. Ses ports n’étaient publiés que sur
localhost ; acceptation du certificat de test limitée à la factory de qualification.
La validation TLS de production n’a pas été relâchée.

Les tests de préparation et d’import HTTP passent aussi, chacun sur sa propre base,
pour éviter la pollution entre suites. Les 3 tests MIME/OAuth simulé/PDF-DOCX passent.
Les chemins de fixture autorisés sont strictement bornés sous/run/nora-mail-qa.
Tous les conteneurs, credentials, OpenBao et tmpfs de qualification ont été supprimés.

## OCR : défaut reproduit et corrigé

Le moteur reconnaissait le texte d’une image, mais le rendu texte de Mail utilisait
le mode par défaut du générateur OfficeParser : sur un PDF scanné, le résultat
restait `[Image: …]`. Lorsque `readerOptions.ocr` est explicitement vrai, le lecteur
demande maintenant `includeImages: "ocr-text-only"`. Sans activation OCR, le
comportement existant est conservé.

Régression réelle : image et PDF scanné synthétiques, aucune couche texte dans le PDF.
Sans OCR, le marqueur 7319 est absent ; avec OCR, FACTURE NORA et 7319 sont retrouvés.
Le test a été exécuté dans un espace réseau isolé sans interface externe : aucun
LLM, API de vision ou envoi du document à un service distant. Modèle linguistique
Tesseract local, provenance et empreintes enregistrées. Annulation vérifiée aussi.

Les images PNG/JPEG autonomes restent retournées comme images MCP natives : ce
changement n’ajoute pas d’OCR implicite sur celles-ci. La reconnaissance locale
sur PNG a été vérifiée séparément, sans prétendre qu’un nouvel outil OCR est exposé.
La qualification utilise la langue anglaise ; elle ne garantit pas l’exactitude
sur tous les documents, langues ou niveaux de qualité. L’OCR global de production
n’a pas été activé implicitement par cet essai.

## Publication et limites

Types/build Mail, audit npm sans vulnérabilité signalée et 336 frontières de dépendances
passent. Sauvegarde SQL/OpenBao chiffrée copiée et relue hors hôte avant publication.
Service Mail redémarré proprement ; santé locale positive, accès MCP anonyme 401,
les quatre comptes passent à nouveau leurs vérifications après publication.

Aucune migration, permission de worker, connexion, signature, modèle ou design
modifié. Les essais physiques push/micro ne font pas partie de cette demande.
L’extension disque attend une décision, dont le plan d’opération est conservé hors Git.

[Preuves synthétiques et rapports expurgés](../../output/qualification/disk-mail-2026-12-10/).

## Adresse principale Gmail : second correctif

Un contrôle réel de pré-envoi a reproduit le refus de l’adresse principale :
Google retourne isPrimary=true sans verificationStatus. Ce dernier champ ne
concerne que les alias personnalisés, selon la
[référence Google](https://developers.google.com/workspace/gmail/api/reference/rest/v 1/users.settings.sendAs).
Le contrôle préalable accepte désormais l’adresse principale attestée par Google ; les
alias secondaires exigent toujours accepted et l’adresse doit correspondre exactement.
Test rouge/vert : principale sans ce champ acceptée, alias validé accepté,
alias pending et adresse absente refusés. Aucun changement de compte, identité,
signature ou consentement Google. Aucun message envoyé via Gmail pour ce contrôle.

Le test OCR a également passé sur l’architecture ARM 64 du serveur MCP, hors réseau,
sous plafond mémoire 768 Mio/CPU 1 cœur, sans changer l’activation OCR du service.

## Décision et suppression du 10 décembre

Après refus du volume supplémentaire, Jérôme a demandé de supprimer entièrement
les deux premiers éléments du tableau : `/var/lib/nora-trader/observations` et
`/projects/sui-entretien-remunere`. Suppression définitive réalisée après contrôle
des tâches, conteneurs, montages et fichiers ouverts. Le collecteur
`nora-trader-observer.service` a été arrêté et désactivé avant suppression.
Les autres services de trading ont été conservés ; la tâche Nora liée au bot de
compétition était déjà en pause et n’a pas été réactivée.

17 160 466 432 octets récupérés, soit environ 16 Gio. Disque à 48,7 % utilisés,
17,5 Gio libres. Les deux chemins sont absents ; aucune extension achetée.
La mention d’attente d’extension dans les sections précédentes décrit l’état
avant cette décision. L’alerte de capacité est désormais résolue.
Preuve : `output/qualification/disk-mail-2026-12-10/removal-approved.json`.
