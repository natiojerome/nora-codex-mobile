# Notifications et Web Push — tranche 1

## Contrat et limites mobiles
Centre de notifications par profil et Web Push standard (Service Worker, Push API,
VAPID/RFC8291 via web-push), aucune dépendance à un LLM. Installation PWA légère :
manifest/icône, pas de cache des conversations ou credentials, pas de mode hors
ligne simulé. iOS nécessite une app ajoutée à l'écran d'accueil et une autorisation
après geste explicite ; disponibilité détectée et explications dans l'interface.
Capacitor reste une option native ultérieure, pas nécessaire au Web Push actuel.
Sources : https://developer.mozilla.org/en-US/docs/Web/API/Push_API
https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
https://github.com/web-push-libs/web-push

## Événements et centre
Fins logiques succeeded/failed et needs_reconciliation, missions principales
seulement, pas d'échec retenté, enfant délégué, annulation volontaire ou backfill.
Automatisations : respecter le notify figé de l'occurrence. SQL même transaction
que le statut ; unicité mission/type, profil issu du fil. Centre :50 entrées/page
par curseur, compteur non-lues, marquer lu et tout lire sans toucher les arrivées
postérieures au dernier numéro affiché. Préférences CAS par profil : terminée,
échec, intervention, pushEnabled (false par défaut). Autres cases true par défaut.
Préférences de catégorie appliquées aux futures entrées ; historique préservé.
Lien vers mission/conversation existante, accès vérifié après connexion et selon
le compte actif ; ne jamais changer automatiquement de profil depuis un lien push.

## Confidentialité et abonnements
Push générique : Nora / Une mise à jour est disponible. Seul notificationId dans
le lien /notifications?notification=UUID, aucun nom, texte du chat ou clé.
Service worker sans fetch handler/cache privé ; clic même origine vers le centre,
lecture de l'entrée via session avant ouverture du bon fil.
Autorisation uniquement au clic Activer sur cet appareil, jamais au chargement.
Abonnement lié au hash de session navigateur et son expiration. Dispatcher dans
la passerelle nora-web : validation du fichier de session encore valide/profil
avant chaque envoi, API privée pour réclamer/acquitter les jobs. Déconnexion et
changement de profil révoquent l'ancien fichier ; même si la révocation SQL échoue,
aucun nouvel envoi validé avec cette session. Un envoi déjà en vol peut aboutir,
toujours générique. Max5 abonnements actifs/profil, endpoint unique sans double
envoi au même navigateur. Désactivation possible par appareil ou globalement.
Clé VAPID privée dédiée nora-web en fichier0600, sauvegarde privée, jamais au modèle
ou dans JS. Seule clé publique servie. Endpoints HTTPS sur allowlist stricte des
services FCM/Mozilla/Apple, pas de port/auth/fragment/redirection ni proxy libre.
Abonnements/clefs navigateur confidentiels SQL RLS, jamais en GET/logs/rapports.

## Livraison durable
Notifications + jobs par abonnement atomiques, activation sans rattrapage.
Envoi via file bornée, pas de modèle : lease avec token, au plus20 jobs/cycle et
5 essais, backoff exponentiel, Retry-After borné, expiration24h.
404/410 désactivent l'abonnement ; issues inconnues retentées de façon bornée,
déduplication visuelle par tag notificationId (pas de garantie exactly-once réseau).
Préférences, lecture et révocation revérifiées avant envoi. Un fournisseur acceptant
le push ne prouve pas l'affichage sur le téléphone. Statut de test explicite :
en attente / accepté par le service / refusé / expiré.
Bouton test : action humaine pour cet appareil, UUID stable et limité à un/minute.
Pas d'envoi réel aux appareils existants pendant la qualification opérateur.

## UI et réception
Route /notifications, cloche compacte et badge dans header, pas d'item supplémentaire
dans le menu mobile déjà dense. Filtres Tout/Non lues et réglages en overlay.
Messages utiles et états vide/erreur/chargement, refus permission, non supporté,
iOS ajout accueil, abonnement expiré, push serveur indisponible. Rechargement et
retour gardent le bon fil, aucune action de validation exécutée par une notification.
Tests core/transports cryptographiques, PG isolé/concurrence/RLS/reprise/préférences,
HTTP cookie/origine/compte, SW push/clic et UI320..1440. Auto-revue, sauvegarde,
déploiement, contrôle live sans LLM, préservation conversations, docs/GitHub.
Essais écran verrouillé/app fermée/réseau sur téléphone utilisateur restent
explicitement à qualifier depuis le bouton d'activation/test.
