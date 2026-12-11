---
name: infra-suppression
description: "Supprimer un serveur Hetzner exactement identifié et vérifier disparition et coûts résiduels, sans étendre la portée aux ressources annexes."
---

# Supprimer une ressource autorisée

Il faut fournisseur, identifiant exact, nom attendu, motif/périmètre et autorisation couvrant la suppression. Les outils actuels permettent ici la suppression d’un serveur Hetzner ; le DNS OVH suit infra-dns.

1. Lire hetzner_server et vérifier id, nom, protections et données attachées. Relever ce qui doit être sauvegardé ou conservé avant l’effet irréversible.
2. Ne pas inclure implicitement volumes, IP, domaines ou ressources clientes non nommés. Si un outil manque pour connaître leurs coûts ou les supprimer, conserver la limite explicite.
3. Appeler hetzner_server_delete avec expectedName, confirmed et operationId. L’autorisation déjà donnée ne se redemande pas, mais une nouvelle cible ou destruction hors périmètre remonte à Nora.
4. Lire le reçu et vérifier l’absence de la ressource. Après coupure, utiliser hetzner_operation_get ou hetzner_operation_reconcile ; ne pas annoncer un échec puis répéter sous une nouvelle clé.
5. Pour un serveur de test créé par la mission, récupérer les preuves utiles puis vérifier son nettoyage même si le test a échoué.

Retourner cible supprimée, état final observé, données préservées et frais/ressources résiduels connus ou non vérifiés. Une opération acceptée n’est pas une suppression terminée, et « archivé » n’est pas « supprimé ».
