# Auto-revue — composition compacte et projet du fil

Auto-revue de l’implémentation, pas une revue indépendante.
Spec : ../specs/COMPACT-ET-PROJET-DU-FIL.md.

## Choix et points vérifiés
- Polices/contraste conservés ; la compacité vient des boîtes d’icônes uniformes,
  des libellés courts et des ellipses ciblées, sans tronquer le corps des messages.
- Suppression du composeur complet/compact hors conversation ; création explicite
  et sans envoi en modal. Les anciens liens nouvelle-conversation ouvrent le choix.
- Recherche/pagination MCP en module dédié, erreurs et attente dans le dialog.
  Annuler ne crée rien ; la création conserve sa clé d’idempotence par cible.
- L’association vérifie le projet côté gateway ; aucun chemin choisi par le client.
  Verrou de session partagé avec la soumission ; missions actives/interrompues
  bloquantes, même cible idempotente, projet concurrent différent rejeté.
- Conservation des missions, du titre, modèle, permissions et brouillon. Pas de
  déplacement de fichiers ; nouveau workspace uniquement pour les prochains runs.
- Ancien checkpoint marqué recoveryPending pour la restauration bornée existante ;
  interdiction de réessayer une ancienne mission dans un workspace devenu différent.
- Réponse d’association perdue : lecture du fil avant tout nouvel essai ; navigation
  conservée si le dialog est fermé pendant une opération.

## Limites explicites
Rattachement d’un fil personnel uniquement. Un fil déjà lié n’est pas déplacé vers
un autre projet. Un modèle long est abrégé visuellement dans le footer sur une
ligne, son identifiant complet reste dans le titre et dans le contenu accessible.
Les essais navigateur utilisent Chromium émulé, pas un appareil physique. Aucune
association d’une conversation utilisateur réelle n’est faite pour qualifier.

Validation : check/format/build réussis, 64 tests backend (1 groupe PostgreSQL
sauté dans npm test), puis 19 tests PostgreSQL réellement exécutés en base isolée.
Les 14 suites UI passent, puis Onde et Projet rejouées sur les derniers ajustements.
Recherche du sélecteur et insertion d’un prompt vers un nouveau fil couvertes sans
envoi ; captures à 320/390/768/1440. Débordement natif du fieldset corrigé par
min-inline-size:0 et contrôlé par assertions géométriques, sans cacher le défaut.

Publication vérifiée : API/gateway/assets déployés avec sauvegarde privée préalable,
services sains. Audit HTTPS des 37 routes sur quatre formats, y compris création
en modal sans écrire un fil. Icônes du header mesurées 40 × 40, SVG 20 × 20 et
footer sans retour à la ligne. Assets identiques au build. Zéro écriture métier,
préférence ou appel modèle pendant la qualification ; cookie QA révoqué.
