# Raccordements du compte — auto-revue du 10 décembre 2026

Configuration opérateur, aucun code/runtime modifié. Revue par l’agent ayant
réalisé les opérations. Contrat : ../specs/ACCOUNT-SERVICES-SETUP.md.

Identité natio.jerome@gmail.com vérifiée au portail et à Nora mobile, même UUID.
Cinq clés nommées Nora mobile — GitHub/Hetzner/OVHcloud/Mail/Recherche transmises
directement aux API authentifiées, sans valeur dans les commandes ou preuves.
Cinq connexions créées puis découvertes : 11/11/10/19/4 outils. Douze services
raccordés au total hors WhatsApp ; aucun doublon. Les clés et sélections des
connexions existantes et les deux connexions WhatsApp sont identiques avant/après.
Le transport MCP est raccordé ; les nouveaux outils ne sont pas sélectionnés pour
le modèle. La limite existante de32 outils n’a pas été modifiée.

Seize anciennes clés ont des libellés lisibles avec client/service/usage, sans
rotation ni révocation. Transaction avec comparaison des anciens libellés et
contrôle des empreintes/expiration/révocation inchangées ; WhatsApp exclu.
Vérification finale via portail authentifié :17 anciennes clés conservées et5
nouvelles, libellés attendus, métadonnées publiques des anciennes clés inchangées.
Ces changements de métadonnées ne changent pas les générateurs de libellés des
clients historiques : une reconnexion future peut encore recréer un ancien format.

Sauvegardes privées chiffrées avant/après, hors nora-dev, relues intégralement.
Aucun arrêt ou redémarrage, aucun appel LLM/message/achat ou mutation fournisseur.
Sessions techniques supprimées/révoquées. Copies de travail des nouveaux tokens
retirées des reçus opérateur après sauvegarde ; leur configuration privée normale
reste dans le stockage existant de Nora. Les essais utilisent les API déployées,
pas une simulation ; aucune suite de compilation lancée pour ces données seules.

Limites ouvertes : les jetons Hetzner et OVH principal existent dans Natio V4,
mais ses outils ne proposent pas d’export/transfert. Aucune lecture directe de sa
base ou de son coffre, aucun compte Vapoliquid repris. Deux décisions demandées :
source/transfert sécurisé et activation au-delà des32 outils. Ne pas annoncer les
fournisseurs configurés ou tous les outils activés. Les libellés se restaurent
avec le relevé privé ; un retrait des nouveaux raccordements ne doit viser que
leurs cinq IDs, sans toucher les clés ou données antérieures.
