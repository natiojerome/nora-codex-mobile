# Auto-revue — cohérence des actions et archives

10 décembre 2026. Revue du diff par l'implémentation, pas indépendante.

Audit des44routes produit : titre/manifeste/menu, liens déclarés et actions par
module (conversations, projets, prompts, skills, agents, mémoire, notifications,
tâches/règles/webhooks, fournisseurs/MCP, fichiers/PJ/PDF, wallets, données privées,
réglages et accès). La matrice route-audit.json distingue changements de titre et
revue sans modification. Ce relevé de source ne vaut pas essai exhaustif des44
parcours métier ; les essais navigateur détaillés sont séparés.

Corrigé : Archiver/Désarchiver dans les réglages, bouton de liste à l'intérieur
de sa ligne, URL Archives stable, filtreSQL avantLIMIT, état dérivé du compte,
conversations vides accessibles après désarchivage. Réutilisation des préférences
et reçus existants, sans nouvelle migration ou transformation des données. Classement
local au compte Nora, aucune demande d'archivage de la copie Conversations MCP.
Corbeille/Restaurer distincts de Archives/Désarchiver. RLS et filtre du profil
vérifiés avec60conversations actives, archives anciennes/vides et autre compte.
Le paramètre de filtre absent garde les clients historiques ; true/false fermé,
corbeille prioritaire. Les échecs gardent l'opération UUID pour le prochain essai.

Autres corrections : titres de maquette et fonctions promises trop largement,
Activité/Détail d'une demande/Journal, Réglages/Fournisseurs, Pièces jointes,
contexte de conversation et prompts actifs, export limité aux messages chargés
de la bonne conversation, Échouée distinct de Annulée, Désarchiver dans les tâches,
lecture des notifications, pause/reprise et suppression de données privées ponctuelles
correctement décrites. URLs métier et permissions conservées.

Tests : types770frontières, format/build44routes,150tests backend+1SQL optionnel
ignoré,35tests PostgreSQL isolés passent. CLI Playwright mobile320/desktop1440 :
aller-retour archivage immédiat, reload, lien direct Archives et bouton de ligne,
ancien titre long, échec réseau/rejeu et aucune suppression/envoi de message.
Suites existantes corbeille/onglets Réglages/tâches/règles/webhooks passent.
Le test corbeille utilisait encore #prompt, remplacé par le rôle accessible du
composeur existant ; assertions corbeille/réponse perdue/restauration conservées.

Limites : les anciens clients ne passant pas le filtre serveur gardent leur
pagination historique. L'archive est du classement et ne désactive pas une tâche.
La copie distante n'est pas désarchivée/archivée par cette action. Les labels de
services/compétences provenant d'un serveur externe restent ceux de sa source.
Aucun essai modèle ni installation, aucune CI ajoutée.

Identité du chargement initial : titre navigateur neutre Nora et favicon du logo
approuvé réutilisé ; le titre contextuel est ensuite appliqué par la route.
