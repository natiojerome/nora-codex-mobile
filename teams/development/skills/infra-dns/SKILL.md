---
name: infra-dns
description: "Modifier ou supprimer un enregistrement DNS OVHcloud ciblé, publier la zone et distinguer état fournisseur de propagation DNS."
---

# Modifier une zone DNS OVHcloud

Entrées : compte/zone, type, sous-domaine, valeur attendue et nouvelle valeur ou suppression autorisée. Lire ovhcloud_status et ovhcloud_dns_records avec pagination.

1. Retrouver l’enregistrement exact. Préserver les autres valeurs d’un même nom/type ; ne pas traiter le premier résultat comme une cible non ambiguë.
2. ovhcloud_dns_set utilise expectedTarget comme valeur observée, target comme nouvelle valeur, ttl et recordId si le contrat le requiert. Une valeur attendue vide n’est admissible que pour la création prévue par le contrat.
3. Pour supprimer, ovhcloud_dns_delete exige notamment recordId et expectedTarget. Ne pas remplacer une suppression ciblée par la suppression du domaine ou de la zone.
4. Publier avec ovhcloud_dns_refresh lorsque le parcours le nécessite et que la modification est autorisée. confirmed reflète cette même autorisation ; conserver une clé d’opération par mutation.
5. Relire enregistrements et reçus. En cas de conflit, relire avant décision ; en cas d’issue inconnue, ovhcloud_operation_reconcile sans réécriture sous une nouvelle clé.

Rendre zone, cible, avant/après, état de publication et éventuelle propagation vérifiée. La lecture fournisseur ne prouve pas la propagation publique. Achat/renouvellement de domaine et création de boîtes mail ne sont pas fournis par ces outils DNS : signaler ce manque au lieu de les simuler.
