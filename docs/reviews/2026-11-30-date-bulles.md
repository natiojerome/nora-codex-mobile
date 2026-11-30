# Auto-revue — date numérique des bulles

Auto-revue, sans revue indépendante. Spec : ../specs/DATE-COMPACTE-BULLES.md.
Format partagé JJ/MM HH:mm via Intl.formatToParts, fuseau du profil conservé,
changement de jour testé à La Réunion ; tiret pour date invalide. Datetime ISO
conservé, titre complémentaire. Les dates des listes restent inchangées.
Grille du header en une seule ligne, nom réductible avec ellipse, date non
repliable et actions conservées. Corps de message et footer restent pleine largeur.
Les messages partagés utilisent le même format et un time sémantique. Le libellé
Conversations partagées conserve la mention lecture seule et n’annonce pas une
reprise moteur déjà fonctionnelle. Aucun changement backend, de données ou de voix.

Check, formatage et build réussis ; 64 tests backend passent (groupe PostgreSQL
sauté, stockage inchangé). Suites Onde et Données distantes réussies : date
numérique/alignement mesurés sur les formats du produit, copie partagée vérifiée,
fuseau UTC/Réunion et passage au jour suivant testés. Capture 320 px relue.
Preuves : qualification/ui/numeric-dates.

Déployé : assets seuls. Contrôle HTTPS sur cinq formats, dates et alignement
vérifiés sur les messages réels, assets identiques au build. Zéro appel modèle ou
écriture métier/préférence ; session QA révoquée. Pas de test sur téléphone physique.
