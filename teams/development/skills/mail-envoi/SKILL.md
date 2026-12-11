---
name: mail-envoi
description: "Envoyer un brouillon dont l’envoi est autorisé, contrôler l’acceptation et réconcilier un résultat sending/unknown sans renvoi."
---

# Envoyer et réconcilier

Il faut un brouillon final identifié, sa version, ses destinataires et une intention qui couvre l’envoi. Les restrictions d’interlocuteurs fournies par Nora restent applicables.

1. Relire mail_draft_get et vérifier boîte/identité, To/Cc/Bcc, objet, signature et pièces. Une ambiguïté bloquante retourne à Nora ; ne pas redemander une autorisation déjà acquise pour ce message.
2. Appeler mail_send avec id, version et operationId stable. Ne pas utiliser un envoi comme test de connexion.
3. accepted signifie acceptation SMTP/Gmail, pas livraison finale. Examiner destinataires acceptés/rejetés et copie dans Envoyés avant de résumer le résultat.
4. sending/unknown ou perte de réponse : utiliser mail_send_reconcile avec l’ID prévu au contrat. Le service recherche le Message-ID ; une recherche vide ne prouve pas un échec. Aucun renvoi automatique.
5. rejected est un refus connu. Un nouvel essai suit l’intention autorisée et le parcours d’un nouveau brouillon ; ne pas boucler sur la même opération rejetée.

Retourner IDs, état exact, refus partiels et vérification restante, sans recopier inutilement le contenu privé. Ne jamais annoncer « livré » sur la seule preuve accepted ni « annulé » si le réseau était déjà engagé.
