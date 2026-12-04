# Dépôt public et installation depuis GitHub

Demande explicite : rendre natiojerome/nora-codex-mobile public et garder le
script d’installation dans ce dépôt. Ne pas publier .nora, l’état serveur ni les
credentials ; contrôler l’historique avant de changer la visibilité.

install.sh à la racine est l’entrée canonique, exécutable sans build préalable.
Le helper est téléchargé depuis GitHub et vérifié par SHA256. Le téléchargement
du code continue à résoudre une révision exacte et à valider l’archive. Aucun
compte GitHub nécessaire pour le dépôt public ; support des forks privés conservé.
L’ancienne entrée locale reste un wrapper et le build web copie la même entrée.
Pas de dépendance au serveur de dev pour l’installation depuis GitHub.

Réception : analyse des commits et du diff sans secrets affichés ; script et
helper accessibles anonymement sur GitHub ; SHA256 correct, téléchargement
tronqué inactif, contrôles --check et refus de bootstrap sur installation
historique ; tests natifs depuis GitHub sans fournir de jeton. Confirmer la
visibilité publique par lecture anonyme après la mutation. Préserver les données
et la configuration du serveur existant.
