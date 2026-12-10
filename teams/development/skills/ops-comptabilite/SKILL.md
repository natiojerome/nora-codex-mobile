---
name: ops-comptabilite
description: "Préparer et contrôler devis, factures, avoirs et échéanciers ; distinguer brouillon, émission et paiement."
---

# Documents de facturation

- Consulter billing_help et le contrat de l’action ; retrouver le client et lire la configuration de l’émetteur.
- Vérifier lignes, devise, HT/TTC, taxes, échéances et environnement réel/test. Signaler à Nora les ambiguïtés bloquantes.
- Préparer un brouillon et contrôler l’aperçu calculé par le serveur. Ne pas inventer numéro, taux ou total.
- Émettre ou envoyer seulement si l’instruction couvre cet effet ; conserver le brouillon sinon. Un paiement déclaré n’est pas un encaissement.
- Conserver operationId et arguments ; réconcilier une issue inconnue avant toute nouvelle écriture.
