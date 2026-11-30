# Brouillons et suppression des conversations — 30 novembre 2026

## Décision et plan
L’ouverture d’un fil ne suffit plus à constituer une conversation sauvegardée.
Les métadonnées de préparation (identifiant, projet, modèle, mode) peuvent rester
réservées côté serveur pour préserver les réglages et la reprise ; elles sont un
brouillon, absent des listes et de la sauvegarde MCP tant qu’aucun message envoyé
n’existe. Un texte seulement saisi ou un micro ouvert ne publie jamais le fil.

1. Filtrer les listes et l’inscription automatique sur l’existence d’un message.
2. Archiver les copies MCP vides déjà liées, sans déplacer/supprimer de fichiers.
3. Ajouter suppression confirmée et corbeille/restauration durables côté serveur.
4. Réconcilier l’archivage/restauration MCP par l’outbox, puis tester et déployer.

## Suppression
La suppression retire le fil des conversations sur tous les appareils et refuse
l’accès/envoi via un ancien lien. Les données restent dans une corbeille restaurable.
Le MCP actuel ne fournit pas de hard-delete : la copie est archivée avec version
et operationId, sans annoncer un effacement définitif. Le dialog le dit avant le
bouton Supprimer. Aucun fichier du workspace n’est effacé. Une exécution queued,
running ou needs_reconciliation bloque la suppression, sans annuler ses effets.

Tombstone deleted_at, même UUID conservé et PUT/retry d’un fil supprimé refusés.
La restauration est explicite. Un vieux client ne recrée pas silencieusement le fil.
Compte propriétaire dérivé de la session et liaison/projet étrangers refusés.
Suppression et premier envoi se sérialisent sur le verrou de la session.

## Synchronisation
Le worker ne crée jamais de copie pour un brouillon. Une création MCP déjà partie
à l’issue inconnue est résolue avec son opération existante, puis archivée si le
fil est encore vide ou supprimé. Les anciennes copies vides passent à archived.
Un premier message arrivé pendant ce nettoyage rend le fil actif et réveille la
même copie après acquittement, sans double création. Un fil explicitement supprimé
reste supprimé jusqu’à restauration. Archivage/activation par get + update CAS,
reçus persistés, gestion des tours occupés et backoff ; aucune restauration d’une
archive distante indépendante sans intention locale correspondante.

## Réception
Brouillon vide/reload/configuration/micro sans liste ni MCP, premier message unique,
ancien brouillon caché, nettoyage limité aux copies vides liées. Suppression depuis
liste/options, annulation, conflit avec run, réponse perdue, autre appareil et ancien
lien, restauration, MCP déconnecté/reprise et course premier message/archivage.
Tests unitaires/PG/UI, screenshots 320/390/768/1440, auto-revue, sauvegarde et HTTPS.
