---
name: ops-avoir
description: "Préparer ou émettre un avoir complet lié à une facture émise. Signaler les demandes d’avoir partiel ou de remboursement hors capacités disponibles."
---

# Annuler financièrement une facture par avoir complet

## Vérifier la demande

Il faut l’identifiant ou une référence non ambiguë de la facture, le client,
l’environnement, le motif et l’effet demandé : préparer ou émettre l’avoir.
Lire billing_document_get et les documents liés disponibles avant création.
Vérifier que la facture cible est émise et qu’un avoir ne couvre pas déjà l’opération.

## Procédure

1. Comparer le montant à annuler au total de la facture. Le contrat disponible
   billing_credit_full ne crée qu’un avoir complet. Pour un avoir partiel, signaler
   cette limite ; ne pas fabriquer une facture négative ou annuler plus que demandé.
2. Appeler billing_credit_full avec l’id/version de la facture et une clé
   operationId stable. Le résultat est un brouillon lié à la facture d’origine.
3. Lire ce brouillon et son aperçu avec billing_document_preview. Contrôler lien
   d’origine, client, devise, lignes, taxes et montant compensé. Respecter les
   signes calculés par le serveur ; ne pas refaire le document à la main.
4. Émettre via billing_document_issue uniquement si cette émission est demandée
   et que l’aperçu est prêt. Lire ensuite l’avoir et son état PDF. Un échec PDF
   se relance par billing_pdf_request, pas par création d’un autre avoir.

## Arrêt et résultat

CONFLICT : relire facture et avoirs avant de décider d’une nouvelle action.
Issue inconnue : vérifier les documents liés et conserver clé/arguments ; aucune
nouvelle annulation tant que le premier résultat n’est pas établi.

Retourner facture d’origine, ID/numéro de l’avoir, état, montant/devise et PDF.
Un avoir ne rembourse pas le client. Si un règlement existe, signaler la situation
à Nora ; ne pas prétendre avoir effectué un virement ni compenser une déclaration
comptable sans instruction couvrant cet effet.
