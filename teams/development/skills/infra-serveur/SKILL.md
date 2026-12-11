---
name: infra-serveur
description: "Provisionner ou changer l’état d’un serveur Hetzner avec catalogue réel, plafonds tarifaires et preuve d’état, sans déployer implicitement une application."
---

# Gérer un serveur Hetzner

Lire hetzner_status puis l’inventaire. Une connexion MCP ne prouve pas que le jeton fournisseur est configuré ni qu’une dépense est autorisée.

1. Identifier une ressource existante avant création. Choisir type, localisation, image et clés SSH depuis hetzner_catalog ; ne pas inventer de références.
2. Vérifier prix observés et enveloppe autorisée. hetzner_server_create exige notamment maxHourlyEur, maxMonthlyEur et confirmed. Les plafonds doivent rester dans l’autorisation ; préciser les frais annexes non établis, dont IPv4 si demandé.
3. Pour une commande d’alimentation, lire hetzner_server, vérifier id/expectedName et l’effet demandé avant hetzner_server_power. Ne pas redémarrer pour un diagnostic sans portée correspondante.
4. Le champ confirmed traduit l’autorisation déjà établie pour la cible ; il ne justifie pas de la demander deux fois. Chaque mutation garde operationId et arguments.
5. Suivre reçu et action fournisseur avec hetzner_operation_get, hetzner_action ou hetzner_operation_reconcile selon les IDs retournés. Un UUID de reçu, un serverId et un actionId ne sont pas interchangeables.

Vérifier le serveur final et rendre ID, attributs, état/coût observés et limites. Une IP n’est pas une application installée. Une suppression suit infra-suppression, pas une nouvelle création sous un autre nom après issue inconnue.
