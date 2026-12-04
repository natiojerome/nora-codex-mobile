# Publication du dépôt — auto-revue

install.sh est versionné à la racine et pointe vers le helper GitHub. Son SHA256
est vérifié à l’exécution et comparé au source pendant le build et les tests.
bootstrap.sh est un wrapper local, sans seconde implémentation. Le site conserve
un alias de téléchargement du même script, sans être nécessaire à son exécution.
Le code applicatif et les paramètres serveur ne sont pas modifiés dans ce lot.
Un premier essai anonyme a révélé le quota REST partagé de GitHub : le chemin
public résout désormais les références avec git ls-remote non interactif, sans
credential helper ni config Git utilisateur, puis utilise codeload directement.
Un SHA explicite ne nécessite aucune requête de métadonnées. Le cas est testé
sans aucun appel REST ; le chemin authentifié des forks privés reste séparé.

L’historique Git est analysé avec Gitleaks8.30.1 (archive officielle contrôlée par
SHA256), rapport expurgé puis constats revus. Les alertes concernent les empreintes
publiques des assets JS, une clé de stockage local de maquette et la prose Web Push.
Aucun de ces constats n’est un credential. Les détails et vérifications finales
figurent dans docs/QUALIFICATION.md et output/qualification/public-repository.
L’analyse automatique ne remplace pas une garantie absolue d’absence de secret.

La mutation de visibilité est explicitement autorisée par la demande utilisateur.
Aucune réécriture de l’historique ni publication de .nora. Auto-revue uniquement.
