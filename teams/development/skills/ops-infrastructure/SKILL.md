---
name: ops-infrastructure
description: "Inventorier, créer, modifier ou supprimer une ressource fournisseur avec cible, coût et preuve d’état, puis réconcilier les opérations incertaines."
---

# Administrer une ressource fournisseur

## Déterminer cible et capacité

Identifier fournisseur/compte, ressource exacte, environnement et effet demandé.
Lire status puis les outils disponibles ; une connexion MCP active ne prouve ni
l’accès fournisseur ni le droit d’écriture. Ne pas considérer une fonction OVH
mail, achat de domaine ou réseau comme disponible sans contrat correspondant.
Les secrets se configurent dans le portail privé, pas dans les arguments ou rapports.

## Préparer l’action

1. Lister les ressources et lire le détail ; paginer et vérifier ID, nom, région
   et projet. Éviter un doublon lorsqu’une ressource adaptée existe déjà.
2. Pour créer, choisir type/image/localisation depuis le catalogue réel. Vérifier
   prix, période facturée, stockage/IP/frais annexes et plafond autorisé. Un budget
   mensuel n’autorise pas des ressources annexes illimitées.
3. Pour modifier, relever l’état utile au retour arrière. Une modification DNS
   doit cibler zone et enregistrement exacts et préserver les autres valeurs.
4. Pour supprimer, vérifier ID, protections, données attachées et ressources qui
   continueront à être facturées. Ne pas élargir « supprimer le serveur » à des
   volumes conservés, domaines ou ressources clientes non nommées.

## Exécution et vérification

Décrire le contrat courant avant écriture ; conserver operationId et paramètres.
Lire operation_get et l’état fournisseur après acceptation. running/unknown ne
sont pas des succès : utiliser operation_reconcile, sans nouvelle création ni
suppression sous une autre clé. Si la réconciliation reste indécise, rendre reçu,
cible et vérification manquante à Nora.

Après création, vérifier ID et attributs demandés ; une adresse IP seule ne prouve
pas qu’une application est installée. Après suppression, vérifier l’absence de la
ressource et les coûts résiduels. Sacha prend en charge la livraison applicative.

Retourner fournisseur/compte, IDs, avant/après utile, état de l’opération, coût
confirmé ou non établi, limites et chemin de reprise. Aucun changement réel de
DNS ou de service client pour un simple test de connexion.
