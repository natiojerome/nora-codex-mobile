# Agents et portraits humanoïdes — auto-revue du 3 décembre 2026

Il s’agit d’une auto-revue, pas d’une revue indépendante.

Les sept spécialistes ont désormais une mission, des déclencheurs, des exclusions, des livrables, des critères de réussite, des exemples et une personnalité distincte. Les méthodes restent dans les skills. Nora demeure la seule interlocutrice ; les enfants réaffirment leur propre identité. Les quatre portraits sans métier restent disponibles sans leur inventer une fonction.

Le même résolveur alimente le catalogue et les délégations. Le budget de contexte inclut les guides compilés. Nom, rôle, instructions et portrait sont figés au moment de la planification : changer ou retirer un profil ne réécrit pas une mission existante. Les permissions ne sont pas étendues par les nouveaux champs.

Le CRUD conserve les surcharges existantes. Reçus UUID durables, contrôle de version, verrou par compte et RLS protègent des doublons et des écrasements. Une réponse perdue se réconcilie avant répétition. Le navigateur conserve une seule opération en attente par compte, vérifie l’identité de l’éditeur avant d’appliquer un retour et montre le profil courant complet après conflit. Suppression confirmée et restauration gardent le même identifiant.

Défauts trouvés et corrigés : privilège de la nouvelle table absent lors d’une installation fraîche ; titre de modal trop long ; recherche sans style ; onglet tronqué à 320px ; libellé de modèle trop large. Le test de portraits supposait auparavant un atlas unique : il compare maintenant image et position. Le test PostgreSQL de deux missions utilisait le même workspace ; des workspaces distincts qualifient la concurrence sans désactiver la sérialisation prévue.

Prisme et Sillage féminins sont les PNG approuvés inchangés. Leurs variantes masculines et les quatre robots remplacés sont humanoïdes. Les sept autres portraits gardent leurs régions originales. Sources transparentes, fonds CSS et dérivés WebP pour le mobile ; aucune dépendance à une image générée hors dépôt.

Validation : types et 620 frontières, format, build, 114 tests backend réussis et un opt-in ignoré ; 33 tests PostgreSQL temporaires sous TZ=Asia/Tokyo. Les 33 suites UI ont réussi en deux tranches après correction de l’ancienne assertion d’atlas ; les trois suites catalogue/équipe/identité ont ensuite été repassées sur le dernier build. Quatorze contrôles de compatibilité, cinq d’état privé et quatre du bundle passent. Aucun appel de génération LLM pendant la qualification.

Publication et HTTP réel sont attestés séparément dans output/playwright/team-catalog. La qualification API utilise un compte synthétique nettoyé en finally ; le navigateur HTTPS révoque sa session QA. Les notifications sur téléphone fermé/verrouillé et après reprise réseau restent hors de ce lot.

Dernier contrôle visuel : cadrage des sept régions réduit à 300px pour exclure complètement les anciens prénoms dessinés. Le PNG source demeure inchangé. Nouvelle qualification du catalogue et publication du statique après ce correctif.
