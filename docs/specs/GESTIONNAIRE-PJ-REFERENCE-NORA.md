# Gestionnaire de PJ — référence Nora existante

## État et demande
Le dépôt persistant est raccordé et qualifié. Son dialog actuel affiche un bouton
Ajouter en tête et de longues notices, des lignes hautes et peu visuelles.
Jérôme préfère explicitement le gestionnaire de /projects/nora.
Référence lue : apps/web/src/components/AttachmentManager.tsx et styles.css
(bloc attachment-manager) du projet Nora existant, sans modifier ce projet.

## Périmètre et plan
Transposer la composition : plein écran sous 680 px, panneau latéral droit de 520 px
au maximum au-dessus, fond atténué, en-tête icône trombone + titre + compte,
lignes compactes avec miniature/type, nom tronqué et taille, corbeille à droite.
Ligne de transfert avec nom et pourcentage/préparation. Liste seule défilante,
actions Ajouter / Terminer fixes en bas, limites en note discrète.
Conserver le thème du panneau de référence dans des styles locaux ; aucune
modification des en-têtes du chat, de l’explorateur ou de l’API/stockage.
Les limites et fonctions réellement disponibles restent celles de cette version,
pas les anciens plafonds 5/25 Mo du composant de référence.

## Contrats et états
Les actions existantes de dépôt, retrait et aperçu restent raccordées. Aperçu
par miniature et nom, nom complet au survol et accessible. Retrait interdit
pendant transfert/envoi ou réservation. Brouillon et fil conservés à la fermeture.
États vide, rempli, transfert, préparation, erreur et réservation lisibles.
Terminer, croix, Échap et clic hors panneau desktop ferment sans envoyer.
Focus clavier confiné par le dialog natif, boutons nommés, erreurs annoncées.

## Réception
320/390/768/1440, données remplies, nom long, miniature image, PDF et réponse visible.
Comparer à la référence lue : lignes 62 px, vignettes 42 px, actions de pied fixes,
position du panneau et troncature sans débordement. Vérifier transfert réel par
blocs avec perte de réponse, retrait, rechargement, aperçus et historique.
Prouver que la liste longue défile sans déplacer l’en-tête et le pied. Documenter
l’auto-revue, exécuter les contrôles du dépôt puis publier et vérifier les assets.
