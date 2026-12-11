# Reprise après coupure — auto-revue du 11 décembre 2026

## Problème et décision

Toute coupure en mode écriture était assimilée à une action externe inconnue.
Le composeur limitait aussi les demandes à une tentative et une relance créait
une autre mission avec le prompt initial. Résultat : « vérifier les actions »
même après une simple interruption de génération.

La reprise conserve la mission, le plan, les fichiers et le contexte du moteur.
Le budget existant de l'installation est transmis aux nouveaux envois. Il ne
s'agit pas d'une augmentation des quotas fournisseur. Un arrêt utilisateur reste
arrêté ; Reprendre est une action explicite après épuisement des tentatives.

## Points relus et corrigés

- Distinguer une tentative logique et son tour natif : checkpoint par mission et
  phase, identité client persistée avant envoi. Réponse déjà terminée récupérée,
  tour actif suivi, tour interrompu continué, historique indisponible bloquant
  toute création à l'aveugle. Lecture périodique du tour comme secours aux événements.
- Retrouver le checkpoint de cette mission dans son journal, même si une autre
  demande a modifié celui de la conversation. Conserver les métadonnées après
  l'accusé de réception du tour, et pas seulement avant l'envoi.
- Journal d'outils avec identité d'appel et effets externes explicites. Une
  écriture réellement en attente conserve le blocage ; l'annulation, la perte
  de lease et les permissions d'écriture seules ne constituent plus cette preuve.
- Conserver CAS, reçus d'idempotence, isolation de compte, droits actuels,
  concurrence, budgets API et jetons de lease. Reprendre ne crée pas une seconde
  bulle utilisateur. Double clic ignoré et accusé perdu résolu par relecture.
- Ne pas reprendre isolément un spécialiste ; son parent garde la coordination.
  Le changement de phase vers la synthèse ne récupère pas une ancienne réponse.
- Compatibilité des anciens checkpoints et garde sur leur identité facultative.
  Aucun balayage des anciens états ni migration SQL implicite.

## Limites assumées

Le moteur doit pouvoir reprendre ses sessions. Il ne s'agit pas d'une garantie
« exactement une exécution » pour une commande shell arbitraire : la continuation
lui demande d'observer les résultats avant de répéter une action. Les outils MCP
conservent leurs reçus et leur gestion explicite d'issue inconnue. Une permission
révoquée ou un quota épuisé reste un blocage. Les essais RPC/UI sont simulés et
ne prouvent pas à eux seuls une reprise réelle auprès de chaque fournisseur.

Les preuves et la publication sont consignées dans docs/QUALIFICATION.md et
output/qualification/continuation-2026-12-11. Il s'agit d'une auto-revue, sans
revue indépendante revendiquée.
