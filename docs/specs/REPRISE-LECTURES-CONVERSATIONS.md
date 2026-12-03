
# Reprise fiable des conversations — 3 décembre 2026

Périmètre approuvé : navigation rapide, réponses anciennes, réseau/visibilité,
historique et événements sans doublons, brouillon/modèle/lecture conservés.
Les notifications sur appareils réels restent une qualification distincte.

## Contrats

- Les requêtes capturent profil et génération de connexion. Une réponse antérieure
  à une déconnexion/bascule ne peut ni publier des données ni déconnecter le nouveau
  profil. Les callbacks de conversation revalident aussi leur propriétaire.
- Historique : lectures identiques en vol partagées, pagination par fil séparée
  de la tête, curseur avancé non réinitialisé par un poll. Les messages chargés ne
  disparaissent pas parce que la page globale ne les contient pas. Un intervalle
  manquant après coupure est rattrapé automatiquement par pages jusqu'à la zone
  connue, en conservant le curseur historique ; suspension au départ/masquage et
  erreur explicite si le rattrapage boucle sur un curseur. Les versions
  et dates des missions empêchent une régression vers un état ancien.
- Événements : un lecteur par mission, curseur croissant, séquences déjà lues
  ignorées ; erreurs visibles et contenu précédent conservé. Un événement tardif
  ne peut réintroduire du texte ancien ou des données après expiration du profil.
- La reconnexion et le retour visible relisent historique/événements du fil
  courant, sans envoi/rejeu de message. Le polling existant reste borné, sans
  websocket ni nouveau mode vocal. Les lectures échouées se réessaient au retour.
- Chargement, vide et indisponibilité sont distincts. En cas d'échec temporaire,
  les messages et brouillons connus restent affichés. Un404 explicite reste distinct.
- La lecture ne saute pas en bas lorsque l'utilisateur lit plus haut. Retour au
  fil et ajout de messages précédents conservent sa position ; le bas est suivi
  seulement si déjà consulté. Les contrôles et le modèle par fil restent inchangés.

## Réception

Tests synthétiques avant/après : réponses retenues/inversées, pagination suivie
d'un poll, événements concurrents/dupliqués/paginés, fin pendant lecture, échec et
reprise du fil malgré succès global, masquage/retour visible et online, A→B→A,
modèle changé avant réponse ancienne, expiration et bascule ABA, scroll et brouillon.
Contrôles de base, régressions UI, auto-revue et HTTPS en lecture seule ou données
synthétiques interceptées. Aucun appel LLM ni changement SQL/API/permissions ;
aucun contenu utilisateur injecté dans un rapport public.

