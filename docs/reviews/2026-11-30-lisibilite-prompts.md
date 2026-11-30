# Auto-revue — lisibilité et prompts en modal

Revue du diff et des captures par l’agente qui a implémenté le lot, sans revue
indépendante. Périmètre limité aux assets web et tests ; aucune migration ou
modification de politique d’exécution, de fournisseur ou de voix.

## Constats corrigés
- La bibliothèque remplaçait le fil et son scroll : fond conservé, historique
  modal explicite, retour interne et fermeture distincts, liens directs sûrs.
- Une insertion globale utilisait le dernier fil en mémoire : elle remplit
  maintenant le brouillon global sans création ou envoi. La portée d’un prompt
  déjà lié à un fil reste conservée à l’édition.
- Une route prompt après déconnexion pouvait ouvrir le dialog : garde
  d’authentification ajoutée et couverte par test.
- Le modèle long prenait une colonne trop étroite : ligne dédiée au-delà de
  30 caractères ; footer repliable, texte entier, aucun scroll propre.
- Le pictogramme écriture était ambigu avec Renommer : dossier-écriture distinct.
- Le panneau desktop annonçait toujours la lecture seule : mode effectif affiché.

## Validation
Spec : ../specs/LISIBILITE-ET-PROMPTS-MODAL.md. Check, formatage, build et tests
backend ; 64 réussis, groupe PostgreSQL non exécuté car aucun changement de données.
Les 14 suites navigateur passent sur la refonte ; la suite Onde ciblée est rejouée
après les ajustements finaux. CRUD/portées/recherche/insertion, fermeture imbriquée,
liens directs, authentification, brouillons et absence d’envoi sont contrôlés.
Captures relues à 320 et 390 px, géométrie également à 768/1440 px et grands textes.
Tokens testés de 999 à un milliard, valeur exacte conservée dans les attributs.

## Limites
Qualification Chromium émulée, sans prétendre à un essai sur téléphone physique.
Les prompts restent locaux à cet appareil, comme avant. Sur petit écran, les
métadonnées peuvent utiliser plusieurs lignes afin de rester lisibles en entier.

Contrôle HTTPS après publication : 36 routes sur quatre largeurs, assets servis
identiques au build, zéro écriture métier/préférence ni appel modèle ; session QA
révoquée. Déploiement statique atomique, sans redémarrage API/worker/voix.
