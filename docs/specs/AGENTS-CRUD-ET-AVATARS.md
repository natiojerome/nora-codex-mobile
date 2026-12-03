# Profils d’agents et avatars humanoïdes — 3 décembre 2026

## Périmètre approuvé
Quatre choix exclusifs pour Nora : Prisme féminin/masculin et Sillage féminin/masculin ; portraits féminins approuvés conservés. Les sept autres personnages humanoïdes appréciés de la planche éditoriale restent identiques. Atlas, Alma, Zoé et Adam deviennent cyborgs humanoïdes, sans visage-écran ou tête animale. PNG transparents, fonds en CSS, rendu fidèle dans l’interface et captures. Les libellés de portraits restent indépendants du nom libre de la coordinatrice.

Nora reste seule interlocutrice. Les sept profils actifs sont enrichis sans changement de rôle ; Alma/Jules/Zoé/Adam restent des portraits disponibles, pas de nouveaux métiers inventés. Profils portables AGENTS.md et SKILL.md, métadonnées et adaptateur Nora distincts. Pas d’installation massive de profils externes.

## Profils
Fiche structurée : nom, rôle, portrait ; mission, quand intervenir, quand passer la main, personnalité/posture, livrable attendu, critères de réussite, exemples. Les méthodes détaillées restent dans les skills. Permissions toujours héritées ; choix de modèles et disponibilité séparés du contenu de personnalité.

Source des défauts : manifest + AGENTS.md, générateur qualifié. Les surcharges existantes de personnalité/skills/routage sont préservées. Les changements ne s’appliquent qu’aux prochains lots ; les snapshots planifiés et enfants existants restent immuables.

## CRUD par compte
Catalogue avec recherche et filtre, FAB Ajouter, fiches et formulaires en overlays, progression claire et actions fixes. Fiche éditable en quatre onglets Profil, Mission, Style et Exécution ; création personnalisée avec identifiant stable, portrait dans le catalogue autorisé et zéro ou plusieurs skills d’équipe disponibles. Export Markdown standard, sans secrets ni prétendre accorder des droits. Supprimer retire de l’équipe avec confirmation ; profil conservé en tombstone et restauration possible. Aucun effacement de missions, rapports ou fichiers sources. La coordinatrice n’est pas supprimable comme un spécialiste.

API bornée à 32 agents actifs et 64 créations conservées, document validé à 16 000 caractères maximum ; opérations à identifiant UUID et version attendue, reçus durables, conflit sans écrasement, issue inconnue réconciliée avant répétition. Origine/cookie/profil, RLS et versions restent appliqués ; un autre compte ne voit pas ces personnalisations. Ancienne API PATCH conservée pour compatibilité. Suppression/restauration mises à jour dans la version commune ; impossibilité de réutiliser un identifiant supprimé pour une autre identité.

## Implémentation
Contrats/core sans SQL/framework ; profil et compilateur Markdown isolés du transport. Stockage des définitions et surcharges dans le document JSONB d’équipe existant ; table additive de reçus d’opérations par compte avec RLS. Sélection des profils effectifs par le même résolveur côté inventaire et planification. Catalogue des skills d’équipe réellement chargés ; gestion/création des skills natifs dans leur écran existant, sans outil visible non raccordé.

Les préférences acceptent les quatre nouveaux avatars Nora et relisent les valeurs historiques via alias de compatibilité. Le retour à un ancien runtime incompatible est bloqué si des nouvelles personnalisations existent. Pas de modification manuelle des données utilisateur pour la qualification.

## Vérification et livraison
Tests validations, rôles compilés, CRUD et idempotence/CAS, RLS, snapshots immuables et délégation effective d’un profil créé sur PostgreSQL temporaire. UI remplie 320/390/768/1440, recherche, overlays, conflit, réponse perdue, changement de compte, suppression/restauration et absence de débordement ; avatars et transparence vérifiés. Types/format/build/backend et suites UI pertinentes puis régression complète. Auto-revue, sauvegarde privée, migration additive/API/worker/gateway/web, qualification HTTPS avec données synthétiques sans génération payante, docs/design et GitHub.
