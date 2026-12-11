# Rétablir les MCP dédiés Hetzner et OVHcloud

Jérôme précise le11décembre que Nora mobile utilise son nouveau serveur MCP,
mcps.natio.re, et pas Natio Connect V4. Le raccordement Infrastructure V4 était
une erreur : le retirer, restaurer les sélections et méthodes du compte depuis
la sauvegarde, sans toucher aux changements ultérieurs ni aux autres services.
Supprimer la reconnaissance spécifique du service V4 et l'option correspondante.
Conserver le catalogue à la demande et les autres comportements de Nora.

Les deux MCP dédiés restent activés avec leurs outils, mais leurs accès fournisseur
sont absents (status configured=false, version0). Ne pas assimiler connexion MCP
et connexion fournisseur. Les secrets ne sont ni extraits de V4 ni inventés ;
les saisir dans les dialogs HTTPS du portail dédié. Aucun achat ni changement DNS.

Réception : absence de V4 dans les connexions et le catalogue effectif, agents et
quatre skills restaurés, Hetzner/OVH dédiés actifs ; vrais status via SDK/broker,
contrôles ordinaires avant publication et compte/credentials préservés. L'activation
fournisseur reste en attente de saisie privée tant que configured reste faux.
