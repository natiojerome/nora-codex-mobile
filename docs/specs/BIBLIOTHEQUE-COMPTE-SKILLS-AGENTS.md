# Bibliothèque privée de skills et agents — contrat v1

Plan approuvé le 9 décembre 2026. Nouvelle bibliothèque /library sur nora-mcps,
indépendante du modèle et du harness, liée au compte authentifié du portail.
Les clients Nora conservent leurs données locales comme copie de travail ; snapshots
immuables et versionnés par installation source, sans fusion automatique des postes.

## Transport et stockage
MCP Streamable HTTP, identité exclusivement issue du bearer library du compte.
Blobs adressés par SHA256 et isolés par compte ; PostgreSQL bytea, jamais un chemin
fourni par le client. Publication du manifeste atomique seulement après validation
de tous ses blobs, avec operationId et empreinte de requête. Une répétition identique
retourne le même reçu ; autre contenu sous la même clé est un conflit. Snapshots
archivables sans suppression des versions. Liste paginée ; manifestes puis blobs
lus séparément pour conserver des réponses bornées. Export portable nora-library/v1.
Révisions d’un même compte/installation ordonnées, sans écrasement de l’historique.

## Contenu
Skills : SKILL.md et ressources octet pour octet. Agents : Markdown dérivé du même
état que le manifeste structuré complet, celui-ci faisant foi pour la restauration.
Nora : personnalité et préférences d’identité utiles, sans credentials ni sessions
fournisseur. IDs métier stables distincts des noms, chemins et identifiants Codex.
Portée profil/projet par référence stable ; projet jamais considéré comme autorisé
par sa seule présence dans une sauvegarde. Ressources et scripts jamais exécutés
par le service ni par une simple restauration.

## Intégration Nora
Service géré ajouté au portail et au courtier applicatif du profil. File locale
persistante, empreintes et reçus ; après mutation et réconciliation au démarrage
et périodique pour modifications directes. Sauvegardé uniquement après confirmation
MCP ; hors ligne explicite et reprise après réponse perdue sans doublon.
Collecte cohérente, chemins confinés et liens symboliques refusés. Les défauts livrés
par l’application sont distingués des personnalisations du compte.

## Restauration
Réglages Général : état compact et dialog Restaurer. Aperçu lié au snapshot distant
et à l’état local, sélection, intégrité, dépendances, conflits et contexte projet.
Point de retour préalable, restauration skills puis agents/associations, journal
reprenable ; aucune permission, clé ou session fournisseur réactivée depuis l’archive.
Aucun écrasement silencieux. Une panne ne marque pas l’ensemble comme restauré.

## Lots et réception
1. Service /library, identité RLS A/B, blobs/commit/reçus/historique/archive et
   export ; tests SDK/PostgreSQL temporaires, restauration SQL isolée, backup serveur.
2. Collecte et file Nora durables, reprise hors ligne, CAS et états exacts.
3. Aperçu/restauration, instance vierge même compte, conflits et reprise, UI sur
   320/390/768/1440 ; qualification sans LLM, aucune donnée utilisateur d’essai.
Les opérations de migration/déploiement gardent les backups privés préalables et
copie hors machine vérifiée. Aucune migration implicite des anciens services.

## Implémentation cliente v1 et limites
La collecte couvre les skills du profil et des projets locaux possédés, les profils
d’agents actifs/archivés, leurs associations, l’identité et les personnalités
installation/projet. Les overrides de conversation restent propres au fil.
La restauration native réutilise le validateur de packages existant : 32 fichiers,
512 Kio/dossier, 256 Kio/ressource, SKILL.md 64 Kio. Les skills intégrés au produit
sont vérifiés par empreinte et ne remplacent pas une autre version du produit.
Les permissions d’exécution sont conservées sur la destination. Le ZIP exporté
contient manifest.json et artifacts/<id>/<chemin>, sans credentials.

La nouvelle clé library est optionnelle : connexion directe au compte quand le
service est disponible ou reconnexion explicite dans MCP. Les anciens serveurs
restent utilisables. Le fichier privé de liaison passe en version 2 avec cette clé ;
un ancien client échoue explicitement, plutôt que de perdre silencieusement ce droit.
