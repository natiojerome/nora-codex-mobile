---
name: ops-echeancier
description: "Configurer, modifier ou suspendre une facturation récurrente mensuelle, ses périodes et variables, sans confondre génération de factures et prélèvement."
---

# Gérer un échéancier de facturation

## Informations indispensables

Client, environnement, devise, lignes ou abonnement source, date d’ancrage,
intervalMonths, fuseau IANA, facturation d’avance ou à terme échu, éventuelle fin,
langue et variables attendues. Lire les abonnements/règles existants avant création.
Le contrat couvre les mois et multiples de mois ; ne pas convertir une demande
hebdomadaire en mensuelle sans décision de Nora.

## Configuration

1. Si un abonnement porte les prix fixes, lire ou préparer billing_subscription_save
   avec currency et effectiveFrom. Sinon fournir les lignes à la règle. Une
   révision datée ne modifie pas les documents historiques ni leur devise.
2. Créer/modifier avec billing_recurrence_save : ancrage, intervalle, inAdvance,
   timezone et data.mode explicites. Une modification reprend la version actuelle
   et conserve les champs hors de la demande.
3. data.mode=draft prépare les factures ; data.mode=issue autorise leur émission
   automatique future et nécessite une intention qui couvre cet effet. Ne pas
   inventer ce choix, l’ancrage, le fuseau ni une date de fin. Ne pas remplacer un
   échéancier existant par un second pour corriger ses paramètres.
4. Relire règle et abonnement puis consulter billing_period_list/get pour observer
   les périodes réellement créées. Une règle enregistrée ne prouve pas qu’une
   facture a déjà été générée.

## Périodes, changements et reprise

Une période bloquée par des variables se complète avec billing_period_inputs,
puis billing_period_generate selon son contrat et sa version. Ne pas saisir zéro
pour un usage inconnu. Contrôler le document résultant et son aperçu/état PDF.

Pause ou fin : utiliser billing_recurrence_state et, si la demande porte aussi sur
l’abonnement, billing_subscription_state. Relire les deux états ; une pause ne
supprime pas les factures déjà émises. Ne pas générer manuellement une période
que le worker a déjà produite. Conserver les clés d’opération et réconcilier toute
issue inconnue avant reprise.

Retourner IDs de règle/abonnement, état, devise/prix, calendrier et mode, périodes
et documents observés, variables manquantes. Billing n’effectue ni prélèvement ni
paiement Stripe : une facturation automatique n’est pas un encaissement automatique.
