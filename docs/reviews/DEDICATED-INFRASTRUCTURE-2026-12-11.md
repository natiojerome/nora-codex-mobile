# Rétablissement du serveur MCP dédié — auto-revue du 11 décembre 2026

J'ai confondu deux installations : les accès disponibles dans Natio Connect V4
ne devaient pas être raccordés à Nora mobile. Jérôme précise que l'app utilise
son nouveau serveur mcps.natio.re. Cette correction remplace la décision erronée
consignée dans INFRASTRUCTURE-V4-CONNECTION-2026-12-11.md.

## Correction

Suppression de la seule connexion V4 ajoutée au compte, restauration des quatre
skills depuis la sauvegarde et des services d'Adam/Sacha par API versionnées.
Les champs courants non concernés sont conservés ; un skill modifié depuis notre
intervention n'est pas écrasé à l'aveugle. Hetzner et OVHcloud dédiés réactivés,
leurs grants et credentials existants préservés. Ni les autres connexions de
l'app ni les accès V4 des autres outils/projets ne sont supprimés.

Retrait du service V4 de l'éditeur et des schémas spécialistes, ainsi que de sa
reconnaissance particulière par URL. Le code reprend l'état précédemment qualifié
pour ces quatre fichiers, sans restauration globale du dépôt. Documentation et
fiche projet corrigées ; préférence de serveur dédié mémorisée dans ce projet.

## État réel des connexions

Le broker effectif du worker découvre hetzner_status et ovhcloud_status sur les
deux services dédiés. Chacun répond configured=false, version0 ; V4 est absent
du catalogue. Les outils et leurs sélections existent, l'accès fournisseur
n'est donc PAS configuré. Pas d'extraction des secrets de V4, aucune création
ou modification de ressource fournisseur.

Les pages HTTPS de saisie privée existent et répondent200 :
https://mcps.natio.re/?view=hetzner et https://mcps.natio.re/?view=ovhcloud.
Leur formulaire vérifie le jeton auprès du fournisseur avant stockage chiffré.
Saisie requise tant que le jeton n'est pas disponible ; ne pas prétendre avoir
préparé une session navigateur OVH partagée, qui n'existe pas dans cette tranche.

## Réception

Contrôles ordinaires, PostgreSQL isolé et suites équipe/connexions exécutés sur
nora-dev. Aucune nouvelle fonction ni qualification de création de serveur.
Publication réversible sans migration et synchronisation GitHub. Auto-revue
seulement. Résultats définitifs et preuves dans docs/QUALIFICATION.md et
output/qualification/dedicated-infra-2026-12-11.

Premier passage de la suite UI équipe : échec sur un bouton de reprise de reçu
transitoire après reload ; seconde exécution complète réussie sans changement de
code ou de délai. Cause non établie, instabilité de ce scénario à conserver dans
les limites, pas de masquage par augmentation du timeout. La suite MCP passe.
