# Auto-revue — notifications et Web Push
Auto-revue, pas une revue indépendante. Contrat : ../specs/NOTIFICATIONS-PUSH.md.

## Source et permissions
Emission transactionnelle à la fin logique ou needs_reconciliation. Pas de backfill,
enfant délégué, échec retenté ou annulation volontaire. Respect du notify figé
des automatismes. Catégories et pushEnabled versionnés par profil ; push off par
défaut. Aucun modèle, permission supplémentaire ou action de validation exécutée
par une notification. Marquer tout lu utilise la borne affichée, pas le compteur
SQL lu plus tard : les arrivées concurrentes restent non lues.

## Sessions et confidentialité
Abonnement confidentiel associé au hash/expiration de session, sans cookie SQL.
Dispatcher dans nora-web, qui peut vérifier son propre fichier de session ; API et
moteur ne reçoivent pas les secrets du navigateur via des outils modèle. Relecture
de l'autorité, des préférences, de la lecture et du fil non supprimé avant chaque
envoi. Déconnexion révoque le fichier avant toute tentative de désinscription SQL ;
si l'API est indisponible, la preuve de session est tout de même invalidée.
Un message déjà en vol peut aboutir, toujours générique. Aucun titre ou texte du
chat dans le push, seulement un UUID de notification pour l'ouverture authentifiée.
Un lien d'un autre profil ne change jamais automatiquement de compte.

## Transport et reprise
web-push4.0.0 utilise VAPID et aes128gcm ; pas de cryptographie réseau réinventée.
Endpoints HTTPS FCM/Mozilla/Apple en allowlist stricte, point P-256/auth validés,
pas de redirection ni d'adresse arbitraire. Maître VAPID privé nora-web0600,
provision conservatrice, jamais une valeur secrète dans JS, logs ou outils modèle.
4 jobs réclamés par lot, délai réseau8s, lease60s,5 essais max, backoff borné,
expiration24h, TTL transport300s.404/410 désactivent l'abonnement. Réponse inconnue
retentable de façon bornée ; topic/tag UUID dédupliquent côté service/navigateur,
sans promesse d'exactement une fois réseau ou d'affichage garanti.
Service worker sans fetch handler ni cache de données privées. Manifest PWA et
icône carrée transparente existante réutilisés ; aucun paquet mobile natif livré.

## Défauts corrigés pendant l'auto-revue
- Normalisation PushSubscription.toJSON : expirationTime n'est pas transmis au
  schéma strict interne. Profil/dialog revérifiés après la permission asynchrone.
- Les métadonnées de badge sont liées au profil, pas à une valeur globale ancienne.
- Annuler/reconfigurer les alertes invalide pending ET sending avant réactivation :
  les anciens messages ne redeviennent pas envoyables après un off/on rapide.
- Ordre de verrouillage livraisons puis abonnement, et verrou court de préférences
  partagé avec l'émission pour éviter une course de configuration.
- Filtres Non lues et pagination au serveur ; lecture groupée bornée par les entrées
  effectivement chargées. Settings en overlay avec chargement, erreur et retry,
  brouillon CAS conservé. Le chargement du badge ne bloque pas les autres pages.
- Cloche alignée avec les icônes existantes, grille mobile/desktop adaptée ; aucun
  item ajouté au menu mobile déjà dense. Statut de vérification mis à jour si résolu.
- Hook d'arrêt du dispatcher enregistré avant listen ; un arrêt brutal laisse un
  bail réconciliable. Garde de rollback sur les données de notifications/abonnements.

## Limites de preuve
Les tests navigateur simulent la permission et le fournisseur ; ils ne prouvent
pas un affichage sur le téléphone. Qualification déployée dans un profil aléatoire
isolé via script readonly, sans abonnement push, pour ne pas envoyer une alerte
QA sur un appareil utilisateur. Le test OS écran verrouillé/app fermée/réseau
nécessite l'activation humaine et le bouton Envoyer un test. Statut accepté par
le service push distinct de reçu/affiché. iOS doit être installé à l'accueil ;
Capacitor et la voix continue restent des tranches suivantes. Historique SQL
sans purge, centre50/page et5 abonnements actifs/profil.


Réception technique :96 backend,32 PG temporaires (fuseau différent),24 suites UI
puis parcours ciblé,9 rollback/5 état privé/2 clés VAPID. Centre réel qualifié par
script isolé sans appareil contacté ; contrat de suppression de fixture corrigé.
39 routes×4formats/65 assets,10 conversations/44 messages MCP préservés.
Sauvegardes privées, migration019, services et source GitHub maintenus. Validation
OS/téléphone encore attendue ; aucune revendication de réception réelle.
