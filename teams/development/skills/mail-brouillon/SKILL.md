---
name: mail-brouillon
description: "Préparer ou réviser un brouillon avec identité, références du fil, destinataires, signature et pièces jointes contrôlés, sans envoi implicite."
---

# Préparer une réponse ou un nouveau message

Entrées : objectif, compte/identité, destinataires, contexte déjà lu et éventuelles pièces. Conserver la même boîte et identité dans un fil ; une exception vient d’une instruction explicite.

1. Consulter mail_identities et vérifier To/Cc/Bcc. Pour une réponse, reprendre les références rendues pour le message source ; un messageId opaque de lecture ne remplace pas automatiquement un Message-ID RFC.
2. Rédiger dans la langue et le ton du fil, sans répéter présentation ou questions déjà traitées. Ne pas inventer faits, engagement ou pièce jointe.
3. Lire le contrat mail_draft_save : le corps éditable est body avec text/html, destinataires et références. Fournir ce texte sans signature ; le service la compose depuis l’identité, sauf option explicite.
4. Utiliser les IDs de fichiers autorisés dans body.attachments. Pour modifier, relire le brouillon et respecter sa version ; préserver les champs non concernés et les changements distants signalés.
5. Relire le message final via mail_draft_get : signature unique, adresses, objet et pièces. syncError conserve la copie locale mais ne prouve pas la synchronisation distante.

Retourner ID/version, identité, destinataires, statut et blocages. Préparer un brouillon ne demande pas l’envoi ; aucune commande mail_send implicite.
