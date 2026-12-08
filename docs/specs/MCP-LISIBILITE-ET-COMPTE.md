# MCP lisibles et compte séparé — 8 décembre 2026

## État observé

Le menu renomme MCP en Connexions, alors que les onglets affichent MCP. La page
mélange la sélection de profil Nora et les serveurs MCP. Les cartes juxtaposent
statut, obligation, fractions d’outils, portée et URL sans hiérarchie.

## Périmètre et plan

1. Utiliser MCP dans le menu, les onglets et le titre de la page. Garder les URLs
   existantes pour préserver liens, OAuth et contexte du fil.
2. Déplacer le compte actif et le changement de profil dans Réglages. Après
   changement, recharger Réglages pour isoler les caches du compte précédent.
3. Simplifier les cartes : nom et statut, rôle des services connus, outils
   autorisés et disponibles sur une ligne dédiée, portée sur une autre. Retirer
   l’URL de la liste ; elle reste dans le dialog de configuration.
4. Garder les groupes services essentiels et autres serveurs, avec une seule
   explication par groupe. Conserver les actions et droits existants en overlays.

## Contrats et erreurs

Aucun changement API, cookie, droits ou schéma. Les actions MCP gardent leurs
contrats, refus et réconciliations. Le changement de profil conserve son dialog,
sa validation du mot de passe, son erreur locale et son rechargement complet.
Un statut inconnu reste À vérifier, un service suspendu reste Suspendu. Le nombre
d’outils autorisés ne signifie pas que le serveur est disponible. La liste vide,
le chargement et l’erreur de lecture restent explicites.

## Direction visuelle

Conserver Onde et Space : encre #173b40, texte secondaire #526d70, papier #f2f7f6,
accent #087f79, séparateurs #dce8e4. Titres 17–18px, détails 13–14px. Alignement à
gauche, une carte par ligne sur mobile, deux colonnes sur grand écran. Le statut
reste visible sans concurrencer le nom ; les faits ont des libellés explicites.
Éviter de répéter Obligatoire sur chaque carte du groupe essentiel.

## Réception

- Menu et titre cohérents ; aucun changement de profil dans la page MCP.
- Compte et bouton de changement dans Réglages, y compris sans stockage local.
- Passage A → B → A : compte isolé, aucun outil ou droit copié, retour Réglages.
- Gestion/reconnexion des services essentiels et facultatifs conservées.
- Géométrie contrôlée en 320/390/768/1440px, noms et adresses longs, nombre
  d’outils rempli, dialog avec erreur visible, conversation remplie après retour.
- Types, format, build, tests backend et suites UI pertinentes ; auto-revue du diff.
