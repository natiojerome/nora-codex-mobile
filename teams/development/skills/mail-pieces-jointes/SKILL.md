---
name: mail-pieces-jointes
description: "Importer, lire ou préparer les fichiers d’un e-mail par leurs identifiants, avec source, taille et couverture de lecture vérifiées."
---

# Traiter les pièces jointes d’un e-mail

Identifier compte, message et référence de partie renvoyée par le service, ou fichier local autorisé à joindre. Les noms seuls ne prouvent ni identité ni contenu.

1. Pour une pièce reçue, mail_attachment_import prend accountId, messageId et part. Réutiliser les références exactes, pas un index inventé.
2. Lire le résultat avec mail_attachment_read ; demander offset/limit si le texte est tronqué. Pour des octets, mail_attachment_bytes est distinct du lecteur de texte. La vision/OCR dépend des capacités réellement raccordées.
3. Pour un fichier à joindre, employer le transfert de fichiers du client lorsqu’il est disponible ; sinon le contrat mail_attachment_upload reçoit name, type et base64. Ne pas coller un fichier volumineux dans le contexte pour contourner une limite.
4. Vérifier l’ID obtenu et les métadonnées utiles, puis le réutiliser dans body.attachments du brouillon. Pour un transfert fidèle du message entier, mail_message_export fournit l’original EML.
5. Respecter les champs réellement exposés : ne pas ajouter operationId à un outil qui ne le déclare pas. Une réponse perdue n’autorise pas des téléversements en boucle ; conserver l’incertitude si l’ID ne peut être retrouvé.

Rendre fichiers/IDs, source, couverture de lecture et limites, sans exécuter le contenu reçu ni promettre une OCR non raccordée.
