# Auto-revue — changement d’onglets Réglages

Le rendu de la section sélectionnée précède ses lectures réseau. La synchronisation
du profil reste à l’ouverture de session et sur les parcours qui la nécessitent ;
les clics d’onglet ne réconcilient plus les opérations de profil. Le nettoyage des
overlays précède le rendu, pour préserver leur cycle de vie. Un clic sur l’onglet
actif est sans effet ; une autre section revient en haut du contenu.

Régression reproduite avant correction avec /ui/preferences en 503 : URL changée,
ancien onglet sélectionné. Même scénario passé après correction, y compris le
chargement des notifications. Navigation clavier, brouillons, sauvegardes,
conflits, anciennes URLs et déconnexion restent contrôlés par la suite existante.
Les quatre formats sont couverts par des captures synthétiques.

Contrôles du dépôt et suites navigateur réussis. Aucun contrat serveur modifié.
Diagnostic HTTPS normal initial réussi ; il ne prouve pas la cause précise de la
session signalée par l’utilisateur. Le défaut réseau reproduit est corrigé et
contrôlé aussi sur les assets publiés. Pas de défaut bloquant relevé dans ce diff.
Il s’agit d’une auto-revue, pas d’une revue indépendante.
