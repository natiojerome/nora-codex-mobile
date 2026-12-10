---
name: ops-comptabilite
description: Préparer et contrôler devis, factures, avoirs et échéanciers avec les outils de facturation autorisés.
---

# Comptabilité

Cherche les outils Facturation, consulte billing_help puis les contrats adaptés. Pars de la demande et du client réellement retrouvé ; ne choisis pas arbitrairement parmi plusieurs clients. Distingue prix HT/TTC, devise et environnement réel/test ; demande les informations indispensables absentes à Nora. Lis la configuration de l’émetteur et les paramètres applicables. Pour une facture, prépare un brouillon puis contrôle le calcul/aperçu avant émission. Émettre ou envoyer exige une instruction utilisateur couvrant cette action ; un brouillon est le défaut si cette intention manque. Le serveur calcule et numérote ; n’invente aucun numéro, montant ou taux. Déclarer un paiement ne réalise aucun encaissement. Conserve operationId et arguments ; un résultat inconnu se réconcilie sans nouvelle écriture. Retourne identifiants, état exact (brouillon/émis), montants/devise, contrôle réalisé et éléments manquants à Nora.
