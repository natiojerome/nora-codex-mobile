# Auto-revue — Prisme et parcours de connexion

Revue de l’agent implémenteur, pas de revue indépendante.

- Signal très apprécié est conservé explicitement avec Orbite. Piste Prisme
  indépendante, sans modification des assets du produit ni des deux pistes.
- Module access.js consacré aux parcours d’entrée et connexions, studio.js
  conserve agents/skills/personnalités ; choix du modèle par défaut distinct du fil.
- Formulaires et consentement uniquement locaux, cartouche Prototype permanent.
  Mots de passe et clés fictifs vidés avant traitement, adresse non persistée ;
  les tests recherchent leurs marqueurs dans le stockage. Aucun vrai OAuth/API.
- Le compte ne termine pas l’onboarding : fournisseur, modèle puis personnalité.
  États d’attente, refus, expiration et reprises explicitement accessibles.
- MCP : HTTPS sans credentials dans l’URL ; nom de variable validé, aucun secret.
  OAuth reste en attente jusqu’au consentement simulé ; erreur dans le dialog.
- Revue des planches ensemble, connexions, accès et erreurs. Labels secondaires
  renforcés. Formulaires et CTA vérifiés sur 320×568 ; overlays existants conservés.
- Défaut corrigé : balise de saut de ligne affichée littéralement sur la bienvenue.
  Le test des footers distingue aussi les fournisseurs dont les cartes sont les
  actions principales, sans exiger un bouton Continuer artificiel.
- Nouveau stockage nora-prisme-* ; valeurs de démo existantes conservées. Aucune
  connexion réelle, activation de skill ou tâche revendiquée par cette maquette.

Qualification dédiée réussie : 28 vues sur quatre formats, parcours complets,
zéro API et aucune erreur navigateur. Contrôles du dépôt réussis : check,
format:check, build et 25 tests unitaires ; un wrapper PostgreSQL facultatif ignoré.
Pas d’essai sur le téléphone physique. Validation esthétique encore à recueillir.

Vérification HTTPS réussie : assets publiés conformes, parcours compte/fournisseur
et reprise fonctionnels en simulation ; zéro API, aucune erreur navigateur.
Produit, Orbite et Signal préservés byte pour byte. Preuves :
qualification/ui/prisme/live.json et deployment.json. Aucun service modifié.
