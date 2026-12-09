# Listes actualisables et textes utiles

## État réel et inventaire
Les listes Projets/détails, Mémoire, Outils, Skills, MCP, Notifications et Tâches
(y compris Règles/Webhooks) disposent déjà du bouton commun. Fournisseurs, Agents,
Prompts (bibliothèque et actifs), Conversations (actives/archives/corbeille),
Activité, Recherche des demandes et Journal ne l’ont pas. L’accueil montre des
demandes récentes : il reçoit aussi Actualiser. L’explorateur Fichiers dispose
déjà de son bouton contextuel. Les écrans de navigation, formulaires, la
conversation de chat et les sélecteurs en dialog ne sont pas des pages de listes.

## Plan et contrats
- Réutiliser l’icône et le slot commun, avec une vraie lecture : équipe, préférences
  du profil, sessions + sources distantes, missions, événements, fournisseurs.
- Les nouveaux rafraîchissements partagent un état occupé et une erreur visible,
  liés à l’URL et au profil. Doubles clics dédoublonnés ; erreurs sans effacer les
  éléments déjà chargés ; aucune erreur de l’ancien profil affichée au nouveau.
- Prompts : lire les préférences en série avec les écritures, sans rejouer les
  opérations en attente ni déclencher une migration. Conserver onglet, recherche,
  conversation et brouillon. Ne pas modifier refreshStore utilisé ailleurs.
- Supprimer les notices de succès/stockage permanentes (sauvegarde normale,
  profil des prompts), les explications de portée répétées au pied d’Agents/Skills,
  la description introductive Outils et le titre Fournisseurs déjà dans l’en-tête.
  Les titres d’items, sous-sections distinctes, champs, états vides, chargements,
  erreurs, sauvegardes en attente et informations utiles à une décision restent.
- Ne pas supprimer du contenu par une heuristique DOM : corrections explicites
  dans les vues concernées, sans modifier les données ni les contrats serveur.

## Réception
Toutes les listes ont une seule action de rafraîchissement raccordée, même vides.
Vérifier la lecture d’un item ajouté côté service après ouverture, la conservation
recherche/onglet/brouillon, erreur puis reprise, double clic et profil/conversation.
Confirmer l’absence des notices normales et la présence des attentes/erreurs.
320/390/768/1440, données remplies et longs noms. Check, build, format et tests,
suites navigateur ciblées, auto-revue et publication statique sans appel modèle.
