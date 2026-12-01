# Routage et quotas — auto-revue du 1 décembre 2026

Périmètre : ROUTAGE-QUOTAS-BUDGETS.md. Cette passe est une auto-revue, pas une
revue indépendante. Pas de changement des modèles/modes des fils existants.

## Constats corrigés

- L'essai réel finissait correctement mais GET enfant/événements était refusé :
  la session interne était vérifiée par le lecteur public. Vérification du parent
  et tests réels service/PG : accès propriétaire, refus tiers et parent archivé.
- Réservation API et modification des limites partagent le verrou transactionnel
  de claim. Chaque tentative API, gratuite ou facturée, réserve un départ.
  Les tentatives ChatGPT ne sont pas incluses. Pas de plafond financier annoncé.
- Modèles et skills figés par étape. Version équipe contrôlée après résolution ;
  aucun appel réseau sous verrou de mission. Précontrôle frais du tarif gratuit
  avant exécution. Tarif inconnu ou contexte/outils insuffisants = refus.
- Refus métier de délégation rendu lisible au coordinateur, modèles effectifs
  retournés ; plus de consigne affirmant que tous les enfants héritent du modèle.
- Quotas natifs normalisés sans inventer une fenêtre de cinq heures. Cache borné,
  invalidé au changement d'identité ; état absent explicite. Ratio de contexte
  issu du dernier input et de la fenêtre native, jamais du cumul du fil.
- Brouillons/CAS et réponse perdue des limites : lecture de réconciliation sans
  deuxième PATCH. Rendu/polling préserve le brouillon. Changement de profil/
  navigation ferme les overlays et protège les réponses tardives.
- Sélecteur spécialiste : conserve le modèle/niveau configuré à la réouverture,
  écarte un ancien catalogue arrivé après changement de fournisseur.
- Rollback vers une version ignorant les routes/limites refusé si des réglages
  incompatibles sont déjà persistés.

## Limites conservées

Une réservation compte un départ de run, lequel peut contenir plusieurs requêtes
modèle/outils. Aucun montant garanti, aucune comparaison de qualité ou latence
mesurée, aucune qualification de tous les modèles OpenRouter. Le contexte requis
pour le routage est une estimation conservatrice en octets avec marge ; le ratio
visible utilise la mesure native. Gratuité catalogue vérifiée, pas de garantie
sur une facturation extérieure hors contrat fournisseur.
Les erreurs de disponibilité structurées provoquent des pauses bornées. Ce lot
ne fait pas de basculement automatique vers un autre fournisseur. Une écriture
incertaine conserve la réconciliation. Aucun nouvel accès serveur/outils externe.
Les contrôles UI sont Chromium émulé, pas une validation humaine sur téléphone.
