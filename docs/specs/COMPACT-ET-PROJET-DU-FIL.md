# Compact, icônes et projet du fil — 30 novembre 2026

## Plan et réception
Conserver les polices lisibles et le contraste Onde. Corriger la composition,
pas diminuer la taille générale. 1) Icônes carrées homogènes et labels courts.
2) Retirer tous les composeurs et raccourcis de composeur hors conversation.
3) Sélection personnelle/projet en modal avant création. 4) Rattacher un fil
personnel existant à un projet depuis ses options. 5) Tests, auto-revue et publication.

## Mise en page
Icônes SVG sans rétrécissement, boîte carrée et trait cohérent. Barre du fil :
40 × 40 px et pictogrammes 20 × 20 px pour les trois commandes. Menu : libellés
courts sur une ligne. Footer de bulle sur une ligne, modèle tronqué visuellement
avec titre complet accessible, aucun scroll. Textes du message non tronqués.
Les pages QG/projets/réglages/listes n’exposent plus de composeur, même compact.
La création reste le FAB ou l’action Nouvelle conversation ; aucun envoi implicite.

## Projets
Modal de création avec Espace personnel et projets MCP actifs, recherche et
pagination. Chargement, absence de connexion, erreur et reprise visibles dans le
modal. Idempotence de création existante conservée ; annuler ne crée rien.
Rattachement d’un fil personnel via bouton Projet des options. Le serveur vérifie
l’accès MCP et prépare le workspace contrôlé ; le navigateur ne choisit jamais
un chemin. Une conversation déjà liée reste dans son projet (pas de déplacement
inter-projets dans ce lot). Historique, titre, modèle, permissions et brouillon
conservés ; aucun fichier déplacé. Le prochain envoi utilise le workspace du projet.

Transaction verrouillant la session : refus si missions queued/running ou
needs_reconciliation, refus d’un projet concurrent différent, même cible idempotente.
Le checkpoint natif existant est marqué recoveryPending : nouvelle reprise avec
historique borné et instructions du projet, sans reprendre le contexte de fichiers
personnel. Les missions passées sont immuables ; leur relance dans l’ancien
workspace est refusée après rattachement. Aucune association réelle en qualification.

## Validation
Tests HTTP (auth/origine/identité MCP), PostgreSQL isolé (concurrence, missions,
checkpoint/historique, idempotence), UI en fixtures (création personnelle/projet,
rattachement, erreurs, reload, annulation, absence de composeur hors fil), captures
320/390/768/1440. Déploiement avec sauvegarde privée, contrôle HTTPS en lecture seule.
