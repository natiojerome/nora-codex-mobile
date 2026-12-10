# WhatsApp dédié — transition

Le service autonome https://mcps.natio.re/whatsapp est publié sur le serveur MCP,
commit MCP 62a9c9d. Administration du même compte à
https://mcps.natio.re/?whatsapp : connexion, QR privé, vérification, reconnexion et
déconnexion. Huit outils métier, session/moteur par compte, reçus d’envoi durables.

La connexion Nora « WhatsApp — serveur MCP » est préparée dans le registre externe,
avec huit outils autorisés et un secret par référence dans le coffre existant.
Elle reste désactivée tant que le nouveau moteur n’est pas lié au téléphone et
vérifié. L’ancien pont reste actif : la présente livraison ne simule pas une
bascule ni une migration de son historique importé.

Tests MCP : PostgreSQL réel isolé, auth/RLS A/B, CAS, concurrence et réponse perdue
sans renvoi, moteur ARM64 réel et QR privé, SDK HTTPS et portail mobile/desktop,
sauvegardes chiffrées hors machine, SQL et fichiers/SQLite restaurés sans réseau.
Aucun message WhatsApp réel lu/envoyé par ce nouveau service pendant qualification.
Pas de changement de code produit Nora dans ce lot : les parcours génériques MCP
et formulaires privés existants ont été utilisés.

Demande d’appairage affichée, identifiant 76d2366e5c4a61aa9d245f0d, et notification
WhatsApp à Jérôme. Après réponse : vérifier WORKING puis qualification réelle
minimale/reprise et activation de la nouvelle connexion ; désactiver l’ancienne
seulement après vérification. La session ancienne n’a pas été modifiée.

[Preuves expurgées](../../output/qualification/whatsapp-dedicated/).
