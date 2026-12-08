# Pièces jointes persistantes

## État et demande
Le sélecteur actuel accepte quatre fichiers texte de 100 Ko, gardés en mémoire et
recopiés dans le prompt. Aucun original n’est conservé. Demande : plus de formats
et un plafond fortement relevé.

## Périmètre et plan
- Tous types de fichiers acceptés ; 50 Mo par fichier, 20 fichiers / 200 Mo par
  demande. Transfert séquentiel en blocs de 512 Ko, sans charger le total côté serveur.
- Originaux persistants et confinés au workspace du profil/conversation. Brouillons
  rechargés depuis le serveur. Téléchargement dans le chat après envoi.
- Images accessibles aux outils visuels Codex ; texte PDF et DOCX/XLSX/PPTX/ODT
  extrait dans un fichier compagnon borné. Formats non extractibles gardés intacts,
  avec état explicite. Aucun fichier exécuté lors du dépôt.
- Upload idempotent par ID/offset, reprise des blocs après réponse perdue ; finalisation
  vérifiée par taille et empreinte. Suppression seulement avant réservation d’envoi.
- Réservation par clé d’envoi ; aucun retrait pendant une issue d’envoi inconnue.
  Référence et manifeste transmis au moteur, jamais le binaire encodé dans le prompt.

## Contrats, erreurs et limites
Ports sans framework pour dépôt, lecture, réservation et retrait. Adaptateurs disque
et socket isolés ; lecture de conversation autorisée avant accès au workspace.
Cookie, origine, intention de profil contrôlés ; ID et chemins confinés, symlinks et
hardlinks refusés. Réponses explicites : taille/total dépassé, bloc divergent, transfert
incomplet, fichier réservé, disque indisponible, profil ou fil inaccessible.
Extraction isolée, bornée en temps/mémoire/texte/pages et sans décompression illimitée.
Un échec d’extraction n’efface jamais l’original et reste visible. Aucun nouvel appel
modèle pour les tests. Plafond disque de stockage des pièces jointes par workspace.

## Réception
PDF, image, texte volumineux et document Office ; exactitude du téléchargement,
rechargement et changement de fil/profil ; fichiers de plus de 100 Ko et proche de
50 Mo ; rejet au-dessus du plafond. Blocs répétés/divergents, interruption, réservations,
accès croisés, chemins malveillants et contenu actif. Test API avec Postgres temporaire
uniquement. UI 320/390/768/1440, formulaire visible, progression, erreurs et retrait.
Auto-revue, documentation de qualification, déploiement sauvegardé et preuve HTTPS.

## Schéma disque v1
Chaque ID UUID a un original immuable et un .metadata.json version:1 (nom d’origine,
taille, offset reçu, état prêt, MIME identifié, SHA-256, chemin relatif, extraction,
réservation par clé d’envoi et mission éventuelle). Fichiers et métadonnées sont
écrits avec fsync et remplacement atomique de la métadonnée. Les chemins transmis
au modèle sont relatifs au workspace, dans un manifeste NORA_ATTACHMENTS_V1.
Les extractions tournent dans un processus Node dédié : UID/GID nobody en production via /usr/bin/setpriv, groupes supplémentaires vidés,
no-new-privs,
environnement sans credentials, fichier d’entrée hérité en lecture seule, 128 Mo de
heap, sortie bornée et arrêt à 18 secondes. Les limites AppArmor/seccomp du moteur
restent intactes. Les formats binaires non extractibles restent téléchargeables.
