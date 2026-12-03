# Avatars humanoïdes et profils d’agents
3 décembre 2026. Directions Prisme et Sillage retenues, chacune au féminin et au masculin. Femmes approuvées conservées ; deux portraits masculins nouveaux. Atlas, Alma, Zoé et Adam deviennent cyborgs humanoïdes. Les sept autres portraits d’agents appréciés sont conservés depuis la planche éditoriale ; cadrage par région CSS, aucune régénération de leur identité.

[Quatre Nora](nora-4.png) · [Équipe de douze identités](equipe-12.png) · [Composition HTML](index.html) · [Prompts](prompts.json).

Sources PNG transparents : apps/web/assets/portraits. Variantes WebP produites par cwebp (q88, alpha_q100,256px pour les portraits ;1024px pour la planche source). Il s’agit d’un redimensionnement/encodage de diffusion ; les PNG générés restent intacts. Environ394Ko pour les neuf images WebP, au lieu de plusieurs Mo, avec fonds appliqués en CSS.

Les quatre identifiants historiques de préférences restent opaques pour compatibilité : nora→Prisme féminin, alma→Prisme masculin, zoe→Sillage féminin, adam→Sillage masculin. Les classes avatar-assistant-* distinguent toujours ces apparences des véritables agents Alma/Zoé/Adam. Le prénom choisi et la voix sont indépendants du portrait.

Sept spécialistes restent actifs ; quatre portraits sont disponibles pour un profil créé par l’utilisateur, sans attribution automatique de métier. Gestion dans Agents : recherche/disponibilité, FAB, formulaires en overlays, onglets Profil/Mission/Style/Exécution, export AGENTS.md, suppression réversible et restauration. La coordinatrice reste configurée dans Réglages/Onboarding.

[Spec](../../docs/specs/AGENTS-CRUD-ET-AVATARS.md). Les définitions par défaut restent portables dans teams/development ; les profils personnalisés sont persistés par compte et exportables en Markdown. Le runtime conserve droits et modèles séparés de la personnalité.
