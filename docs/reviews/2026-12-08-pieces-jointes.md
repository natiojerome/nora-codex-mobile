# Auto-revue — pièces jointes persistantes

Contrat : docs/specs/PIECES-JOINTES-PERSISTANTES.md.

## Diff et corrections
- Ports/application séparés des adaptateurs disque/socket et de Fastify. La conversation
  est lue avec le profil courant avant tout accès au disque. Les erreurs de fil étranger
  sont traduites en refus explicite, sans accéder au stockage.
- Upload borné à 512 Ko par bloc : le transport ne charge pas 200 Mo en mémoire.
  Taille finale et SHA-256 contrôlés, offsets divergents refusés, répétitions identiques
  acceptées. Originaux et métadonnées v 1 persistants, sans nouveau schéma SQL.
- Dossiers/descripteurs sans suivi des symlinks, fichiers à lien unique, métadonnées
  root privées ; chmod explicite compatible avec l’umask 0077 du service réel.
- Initialement, le bloc d’un fichier finalisé arrivait à une ouverture non autorisée :
  rejet métier déplacé avant ouverture. Suppression des dossiers de transfert retirés.
- Lecture d’un gros fichier par blocs sans relire tout l’historique à chaque bloc.
  Liste des brouillons bornée à 20, métadonnée historique par ID, originaux streamés.
- Réservation par clé d’envoi ; retrait impossible pendant une issue inconnue ;
  même manifeste à la reprise. Refus API confirmé libère la réservation, succès
  lie les fichiers à la mission. Aucun binaire ou texte intégral injecté dans le prompt.
- L’extraction ne tourne pas dans le processus root : setpriv, UID/GID nobody,
  groupes supplémentaires vidés, no-new-privs, environnement sans credentials,
  descripteur hérité en lecture seule. Pas de fallback privilégié. Heap 128 Mo,
  délai 18 s et sortie bornée. Aucun changement des profils AppArmor/seccomp du moteur.
- fflate 0.8.2 présentait un avis de boucle ZIP 64 : remplacement avant livraison
  par 0.8.4 ; audit production sans vulnérabilité connue signalée. Dépendances épinglées,
  lockfile mis à jour puis npm ci exécuté. PDF.js conserve la version 6.5.438 déjà utilisée.
- UI : progression, reprise en sélectionnant le même fichier, erreurs dans le dialog,
  retrait, rechargement, miniatures, aperçu PDF intégré et téléchargement original.
  Captures relues à 320/390/768/1440 avec noms longs et réponse visible.

## Qualification
128 tests backend réussis, une suite PostgreSQL optionnelle ignorée dans npm test ;
33 tests PostgreSQL réussis sur conteneur temporaire dédié. Six nouveaux groupes
couvrent fichier proche de 50 Mo, SHA-256, reprise, quotas, finalisation, réservations,
PDF/DOCX/texte/image, umask, accès croisés et chemins/symlinks/hardlinks.
Types/677 frontières, format/build et quatre gardes produit réussis.
Suites UI attachments, rich-chat, Onde et PDF-reader réussies avec fixtures.
Commande native Node/setpriv qualifiée en root vers nobody sur PDF réel, via un
fichier privé impossible à ouvrir par chemin pour l’extracteur ; résultat lisible
via le descripteur hérité, original immuable et fixtures supprimées.

## Limites explicites
50 Mo/fichier,20 fichiers/200 Mo par demande ; stockage PJ de 2 Go/workspace.
Extraction PDF sans OCR, limitée à 100 pages/200 000 caractères. Extraction texte des
DOCX/XLSX/PPTX/ODT/ODS/ODP, sans promesse de fidélité des formules ou de mise en page.
Formats non extractibles conservés avec état explicite ; aperçus raster PNG/JPEG/
WebP/GIF. Aucun essai modèle réel : disponibilité des originaux et des textes
qualifiée ; pas de certification de compréhension de chaque format par chaque modèle.
La sauvegarde MCP des conversations ne copie pas implicitement ces fichiers locaux.

Auto-revue uniquement, aucune revue indépendante revendiquée. Preuves :
output/playwright/attachments. Publication et contrôles natifs HTTPS à consigner
après déploiement, sans déclarer un envoi LLM réel comme réalisé.

## Publication et qualification réelle
Engine, passerelle et frontend publiés ; API et SQL conservés. HTTPS réel, sans
interception : 50 000 000 octets acceptés, refus à 50 000 001, téléchargement identique
au SHA-256, PDF/Word/CSV extraits et PNG reconnu. Navigateur réel : cinq brouillons
persistants après reload, lecteur PDF et texte Word visibles. L’UID/GID du moteur
peut lire un original avec les permissions déployées. La qualification ne soumet
aucune mission ni appel modèle. Fixtures retirées et cookie temporaire révoqué.
Cinq services actifs ;76 modules sans référence de source map, hashes des assets
ciblés identiques au build. Preuves : output/playwright/attachments-real.
