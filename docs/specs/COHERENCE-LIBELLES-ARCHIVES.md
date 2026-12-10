# Archivage réversible et cohérence des libellés — 10 décembre 2026

État : archive() et restore() existent dans les préférences du compte, mais les
réglages proposent toujours Masquer dans ce profil ; la liste annonce Restaurer
sur cet appareil malgré sa persistance serveur. Filtrage après pagination : une
archive ancienne peut être absente de la première page. Les intitulés du manifeste
présentent encore des maquettes (Refonte accueil), des fonctions absentes
(Recherche globale, Appareils et sessions) ou des synonymes (File des runs/Activité).

Périmètre : archivage de classement réversible, sans supprimer les messages ni
modifier la sauvegarde MCP. Bouton Archiver/Désarchiver selon l'état, y compris
après reload ; bouton Désarchiver directement dans Archives. Rester dans la
conversation après l'action pour annuler immédiatement. URL Conversations
?archives=true, Corbeille distincte. Filtrer avant pagination côté API/SQL avec
les préférences existantes du profil, aucune migration de données. Le mode
historique navigateur garde son filtrage local.

Contrats : option archived true|false sur GET sessions, ignorée pour corbeille ;
champ de résumé archived dérivé du compte autorisé, jamais d'un propriétaire
fourni par le client. Paramètre absent conserve les clients historiques. Erreurs
400 filtre invalide,401/403 accès,503 indisponible ; pas de succès local simulé.
Persistance existante des opérations UUID/reçus conservée. Filtrage avant LIMIT,
curseurs et isolation A/B testés ; ne pas oublier les conversations sans message
mais explicitement archivées. Archives exclues des Actives.

Audit des44routes et des modules d'actions : titres/menu/en-tête/destination
concordants ; Demande/Activité pour les exécutions, Conversation pour le chat,
Désarchiver pour le classement, Restaurer pour la corbeille/sauvegarde, pause
pour l'exécution et activation pour les accès. Garder les termes Skills/Prompts/
Wallets/MCP déjà choisis ; pas de renommage d'URL ou de contrat métier gratuit.
Retirer les libellés qui promettent une recherche ou un export plus large que
l'action réelle. Noter constats corrigés et limites dans docs/reviews.

Réception : archive/désarchive depuis réglages et liste, reload/deep-link,
conversation ancienne après50actives, vide et corbeille, autre profil et erreur
réseau, sans message envoyé. Vérification desktop/mobile avec nom long/réponse.
Contrôles types/format/build/tests/PG isolé et publication HTTPS ; aucune CI,
installation ou mutation des conversations réelles pour les essais.
