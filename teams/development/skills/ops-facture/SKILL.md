---
name: ops-facture
description: "Préparer ou émettre une facture ponctuelle, directement ou depuis un devis accepté, puis vérifier le document et son PDF."
---

# Préparer et émettre une facture

## Entrées et choix du chemin

Identifier client, environnement, devise, prestation ou biens, prix, quantités,
langue, dates d’émission et d’échéance convenues. Lire émetteur, client et documents
existants ; ne pas refacturer une prestation déjà couverte sans intention explicite.

- Depuis un devis : lire le devis et sa décision. billing_quote_convert s’applique
  à un devis accepté et produit une facture brouillon ; préserver prix et devise.
- Sans devis : billing_document_draft avec kind=invoice crée le brouillon. Une
  modification de brouillon transmet id et expectedVersion, sans perdre les lignes.

## Calcul et émission

1. Vérifier la précision de la devise avant conversion des montants en chaînes
   d’unités mineures. Ne pas transformer silencieusement un prix TTC en prix HT.
2. Appeler billing_document_preview avec la date prévue ; contrôler base taxable,
   taxes, remises, total, langue et identité du client. ready=false, donnée fiscale
   manquante ou NEEDS_REVIEW bloque l’émission ; retourner la cause précise.
3. Distinguer « préparer » et « émettre ». Si l’émission est couverte par la
   demande, relire la version et appeler billing_document_issue. Préserver les
   dates fournies ; ne pas inventer une échéance ni un numéro commercial.
4. Relire le document émis. Vérifier billing_pdf_status ; queued/running reste en
   attente. En échec, billing_pdf_request avec retryFailed=true répare le rendu,
   sans créer ni émettre une seconde facture. Un lien de téléchargement demandé
   se crée à partir du fileId PDF, avec billing_pdf_download_create.

## Reprise et remise du résultat

Garder operationId et arguments pour chaque écriture. Après réponse perdue, relire
le devis/facture et les liens de conversion accessibles ; ne pas reconvertir ou
réémettre sous une nouvelle clé. Un état non tranché revient à Nora pour réconciliation.
Une facture émise est figée : utiliser le workflow d’avoir pour une correction
financière couverte ; ne pas supprimer ou modifier le document émis.

Retourner ID, numéro, environnement, état draft/issued, client, total et devise,
dates et état du PDF. Séparer « facture émise », « PDF disponible », « e-mail
transmis » et « paiement reçu » : Billing réalise les deux premiers seulement.
