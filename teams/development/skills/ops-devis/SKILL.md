---
name: ops-devis
description: "Préparer, réviser ou émettre un devis ; enregistrer une décision client documentée. Ne pas créer implicitement une facture."
---

# Préparer et suivre un devis

## Données nécessaires

Client identifié, offre et lignes, quantités, prix et devise, langue, dates et
conditions convenues, environnement réel/test. Réutiliser les informations déjà
vérifiées ; transmettre seulement les ambiguïtés bloquantes à Nora.

## Procédure

1. Rechercher un devis existant avant création ; lire son détail et sa version.
   Vérifier client, environnement et fiche émetteur. Une demande de révision ne
   justifie pas un second devis si le brouillon peut être modifié.
2. Utiliser billing_document_draft avec kind=quote. Pour une modification,
   transmettre id et expectedVersion ; conserver les lignes et réglages non visés.
   Les prix unitaires sont des chaînes en unités mineures de la devise.
3. Appeler billing_document_preview pour la date d’émission envisagée. Contrôler
   descriptions, quantités, remise, prix, taxe, devise, totaux et langue. Si ready=false,
   traiter le motif ; NEEDS_REVIEW remonte à Nora sans inventer de règle fiscale.
4. Si l’émission est demandée, relire la version puis appeler billing_document_issue.
   Sinon terminer avec le brouillon et son aperçu. Le serveur attribue le numéro.
5. Une décision client utilise billing_quote_decide, sur le devis et sa version,
   avec accepted, rejected ou withdrawn selon les faits. Ne jamais fabriquer une
   acceptation pour débloquer la facturation. Une émission ne vaut pas acceptation.

## Fin et cas limites

Après émission, lire le document et son état PDF via billing_pdf_status. Un rendu
en échec se traite par billing_pdf_request avec retryFailed=true ; ne pas recréer
le devis. Le lien PDF, si demandé, vient de billing_pdf_download_create et reste
privé, temporaire et à usage unique. L’e-mail est une tâche distincte.

Si le devis est déjà émis, ne pas tenter de modifier son contenu figé ; restituer
son état et le changement demandé pour choisir une suite conforme au contrat.
Utiliser un operationId stable par action ; réconcilier une réponse perdue.

Livrer : ID, numéro si émis, état, client, totaux/devise, décision connue et état du
PDF. Pour « prépare un devis », le succès attendu est un brouillon contrôlé,
sans acceptation ni facture créée.
