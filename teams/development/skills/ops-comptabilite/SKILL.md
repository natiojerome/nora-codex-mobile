---
name: ops-comptabilite
description: "Orienter une tâche de facturation et contrôler compte, environnement, montants, autorisation et reprise avant les workflows devis, facture, avoir ou échéancier."
---

# Cadre de facturation

## Choisir le parcours

- Offre commerciale ou décision client : ops-devis.
- Facture ponctuelle ou conversion d’un devis accepté : ops-facture.
- Annulation financière complète d’une facture émise : ops-avoir.
- Facturation mensuelle ou par multiple de mois : ops-echeancier.

Appliquer seulement le parcours correspondant au résultat demandé. Ces workflows
complètent ce cadre lorsqu’ils sont sélectionnés. Une ancienne sélection limitée
à ops-comptabilite reste utilisable : lire billing_help, topic=workflows, puis les
contrats utiles ; ne pas supposer qu’un autre skill est chargé.

## Préparer toute écriture

1. Découvrir les outils Facturation et lire billing_help si le parcours est
   inconnu. Les noms billing_* servent à retrouver un outil ; son toolId, sa
   revision et son schéma viennent du catalogue courant.
2. Fixer environment=live ou sandbox depuis le contexte autorisé. En cas de doute,
   remonter ce choix à Nora. Fiche entreprise et devises ne prennent pas ce champ.
3. Lire billing_company_get et retrouver le client par liste puis détail, avec
   pagination. Ne pas créer un doublon sur le seul nom ni départager des homonymes.
4. Vérifier devise, prix HT/TTC, quantités, remises, dates et territoire. Les prix
   sont des chaînes en unités mineures ; les versions sont des chaînes. Vérifier
   la précision via billing_currency_list : 1000 représente 10 EUR, pas 1000 EUR.
5. Faire calculer le serveur et traiter ses blocages. Ne pas compléter un taux,
   une acceptation, une preuve de règlement ou une information d’entreprise au hasard.

## Effets et reprise

Un brouillon, une émission et un envoi sont trois effets distincts. « Préparer »
reste un brouillon ; émettre suit une intention qui couvre l’émission. Le MCP
Billing n’envoie aucun e-mail et ne débite aucun compte. Un règlement enregistré
est déclaratif ; demander sa preuve avant de le déclarer.

Conserver un operationId UUID par écriture et ses arguments exacts. Après CONFLICT,
relire l’objet et résoudre l’écart avant une nouvelle intention avec nouvelle clé.
Après coupure, relire les états ; ne pas répéter une issue inconnue. Un rejeu
idempotent ne se fait que si le contrat et l’état réconcilié l’autorisent, avec la
même clé et les mêmes arguments. Si rien ne permet de trancher, rendre le blocage.

## Résultat

Retourner identifiant, type, environnement, état exact, montants/devise, contrôle
réalisé et éventuel blocage. Un PDF queued/running et un brouillon créé ne prouvent
ni émission réussie, ni livraison au client, ni paiement.
