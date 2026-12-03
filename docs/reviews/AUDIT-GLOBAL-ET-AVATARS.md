# Audit global et avatars validés — auto-revue

Cette revue est une auto-revue, pas une revue indépendante. Le périmètre et les critères sont dans ../specs/AUDIT-GLOBAL-ET-AVATARS.md.

## Corrections observables
- En-tête : des colonnes de32px contenaient des boutons de40px, avec un ancien rayon incohérent. Cases40px, icônes carrées et rayon8px, menu en fin de ligne.
- Configuration desktop : sa structure autonome gardait le menu visible alors que les règles du shell prévoyaient trois colonnes. Les règles suivent désormais la structure réelle. La régression Onde a aussi détecté un décalage de4px entre titre et auteur en desktop : corrigé en gardant son assertion exacte.
- Ancienne destination S121 : elle ouvrait le gestionnaire global des fournisseurs malgré son URL de conversation. Elle ouvre maintenant le sélecteur de CE fil au-dessus de la conversation, avec contrôle du compte et de la génération de navigation.
- Ressource absente : pièces jointes/options/modèle sans conversation, objectifs/blocages/réglages sans projet, demande/journal sans run reviennent à leur liste. Les retours de secours suivent la même règle.
- Mémoire et Personnalité existaient mais manquaient dans les deux menus. Une définition partagée des groupes empêche la divergence mobile/desktop et rend ces vues accessibles.
- Contexte des menus : depuis l’accueil, des liens héritaient silencieusement de la dernière conversation conservée en mémoire. Le menu utilise maintenant le contexte explicite de la route courante, conservé depuis un fil et effacé depuis une vue globale.
- Libellés : groupe d’équipe court indépendant de la longueur du nom choisi, Connexions compact dans le menu, icône Outils correcte et vrai pictogramme terminal pour les vues qui l’emploient.
- Six portraits Nora : grille3×2, images56px au lieu de libellés fragmentés dans quatre colonnes. Les deux nouveaux IDs sont fermés, validés côté API/import et isolés par compte.
- Avatars : humains/bots validés, Lin au carré noir, six alternatives dont Prisme féminin. Sources approuvées et détourage PNG archivés ; atlas WebP pour le navigateur, fonds CSS. Les PNG maîtres restent dans Git et ne sont plus copiés dans le bundle public.

## Couverture et limites
L’audit structurel visite les40entrées du manifeste dans quatre formats320/390/768/1440, vérifie le débordement horizontal, les dimensions/séparations des boutons, les destinations internes et capture chaque vue. Les redirections légitimes et overlays sont des états attendus. Le menu est également vérifié en grande taille de texte, clavier/Escape/restauration du focus ; la portée des liens et les destinations sans sélection sont testées.

Une visite de route ne prouve pas tous ses parcours métier. Les suites dédiées qualifient les états remplis, erreurs, délais, reprises et mutations synthétiques : onboarding, modèles, conversations, projets, prompts, MCP, mémoire, profils, agents, skills, tâches, événements, webhooks, notifications et délégation. Les endpoints volontairement indisponibles dans l’audit structurel sont listés dans le rapport, sans présenter leurs écrans d’erreur comme un parcours rempli.

Pas de génération LLM pendant la qualification, ni de test physique du microphone ou de réception OS des notifications sur téléphone verrouillé/fermé/après retour réseau. Ces limites ne sont pas couvertes par une simulation navigateur. Pas de nouvelle permission, connexion ou source d’automatisation activée.

## Préservation
Les quatre IDs historiques restent acceptés et deux valeurs drone/visiere sont ajoutées. Les profils et contenus existants ne sont pas renommés. Le retour à un validateur limité à quatre portraits est refusé si des préférences nouvelles existent. Pas de migration SQL nécessaire ; stockage JSONB et reçus existants. La qualification native utilise un compte synthétique supprimé en finally, les tests navigateur HTTPS révoquent leurs sessions QA.

## Résultats
Les résultats finaux et captures sont dans output/playwright/global-audit ; la matrice des vues et des suites est dans AUDIT-GLOBAL-PARCOURS.md. Ne pas assimiler le nombre de vues au nombre de scénarios de bout en bout.

Contrôle petit téléphone : le menu complet gardait un léger scroll à320×568 après ajout des destinations manquantes. Les espacements du corps et de l’entête sont resserrés seulement sous620px de hauteur, en conservant les cibles de40px et la taille du texte. L’assertion de non-scroll est conservée. La largeur de marque desktop est aussi corrigée à44px utiles sans changer l’alignement du titre.

Dernier contrôle de portée : la liste des Prompts actifs filtrait encore sur la dernière conversation mémorisée. Elle utilise désormais le paramètre explicite de route ; fixture vérifiant qu’un prompt de fil est absent de la vue globale et présent dans le bon fil. Identité/Onde/continuité repassées après ce changement.

Publication finale vérifiée sur dev.natio.re : source c3e43ae, sauvegarde privée et archive vérifiées, credentials de compte inchangés, barrière retirée, horloge rétablie et cinq services actifs. Aucune nouvelle migration SQL ; six avatars validés et persistés via HTTP réel dans un profil synthétique nettoyé, reçus rejoués sans doublon et autre profil isolé. HTTPS :79assets conformes au build,160vues/format et contrôles de contexte/clavier/Prompts passent ; moteur réel toujours prêt, sessions QA révoquées. Inventaire réel inchangé :12outils locaux,44annoncés sur4MCP connectés,5skills natifs et7spécialisés. Aucun appel de génération de conversation pendant ces tests. Rapports et captures dans output/playwright/global-audit.
