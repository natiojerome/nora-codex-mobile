# Auto-revue — YOLO, navigation et espacements

Spec : [YOLO-ET-NAVIGATION](../specs/YOLO-ET-NAVIGATION.md). Revue du diff par
l'agent implémenteur ; pas de revue indépendante.

## Constats et corrections
- Le navigateur imposait read-only. Le choix hérité est maintenant résolu par
  l'API/stockage, sous transaction, puis enregistré sur la mission. La vérification
  d'idempotence précède la résolution : un replay ne change pas de permissions.
- Défaut global en base, surcharge nullable par conversation. Les limites de
  l'installation restent contrôlées, même pour une permission héritée. La permission
  d'installation rend les choix disponibles ; elle n'active jamais YOLO par défaut.
- Profil nommé nora_yolo : commandes autonomes, réseau et écritures permises dans
  les droits de l'UID moteur, HOME credentials refusé et environnement filtré.
  Ce n'est pas un contournement de systemd, des droits Unix ou des accès MCP.
- Qualification native : le premier essai a révélé une création impossible de
  /.git par bubblewrap lorsqu'un write-root large conservait la protection de
  métadonnées. Overrides explicites des métadonnées du write-root ajoutés ; commandes
  natives hors workspace/réseau autorisées et credentials toujours refusés.
- Profil changé : thread/start avec permissions explicites, restauration bornée
  des échanges terminés, puis turn/start avec les mêmes permissions. Tests des
  trois adaptateurs fournisseur sans consommation modèle.
  Le schéma généré par Codex 0.167 exclut permissions des méthodes stables :
  experimentalApi est explicitement activé lorsque ces profils sont utilisés,
  même sans outil MCP dynamique. Un test empêche cette régression.
- YOLO peut toucher plusieurs workspaces : exécution exclusive et réconciliation
  globale des effets inconnus. Pas de replay automatique d'une mission avec écriture.
- Reprise après incident : une action « Vérifier les actions » expose le journal
  et une clôture sans relance, avec vérification explicite, version et receipt.
  Le navigateur ne peut pas déclarer un faux succès ou relancer via cette route.
- Navigation : retour visible dans l'en-tête, origine interne contrôlée et parent
  de secours pour une entrée directe/rechargée. Fermer l'éditeur de prompts revient
  à la bibliothèque ; revenir au fil conserve identifiant et brouillon.
- Défilement : le patch DOM conservait le scroll entre pages différentes. Une
  nouvelle page revient en haut ; les rafraîchissements de la même page restent
  stables. Boutons/listes groupés sans wrappers imbriqués par erreur.
  Notifications positionnées au-dessus du footer réel, sans hauteur codée en dur.
- Rythme commun des formulaires et overlays, rangées d'actions alignées et espacées.
  Accès Nora compact dans les réglages/bibliothèques, brouillon global conservé.
  Composeur complet inchangé dans QG/projets/conversations. Voix inchangée.

## Validation
Backend : 64 pass et 1 groupe PostgreSQL sauté ; base isolée réelle : 18 pass.
Qualification Codex natif 0.167.0 sans appel modèle. 14 suites UI réussies, puis suite Onde ciblée finale après corrections
de scroll/accès compact et vérification des incidents. Audit HTTPS : 36 routes
en quatre formats, zéro débordement de contrôles, nouveaux modes visibles et QA
révoquée. Services sains, source du moteur comparée à la release ; défaut conservé
en lecture seule, aucune mission ou préférence réelle modifiée par la qualification.

## Limites
Les performances des modèles et leur aptitude à utiliser les outils restent propres
aux fournisseurs. YOLO ne crée aucune capacité manquante. Les suites fournisseurs
sont simulées ; les permissions natives sont testées par commandes réelles.
Aucun réglage global ou de fil utilisateur n'est activé par la qualification.
