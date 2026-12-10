# Raccordement du compte Jérôme — 10 décembre 2026

Demande : reprendre les accès fournisseurs existants Hetzner/OVH principal,
clarifier les noms des clés et raccorder les services du compte
natio.jerome@gmail.com dans Nora mobile. WhatsApp reste inchangé, y compris
l’ancien pont et la connexion dédiée désactivée. OVH Vapoliquid exclu.

État lu : six services intégrés et Facturation raccordés sur nora-dev ; Mail,
Recherche et trois fournisseurs manquent au registre de ce compte. GitHub configuré
sur le portail. Les deux autres jetons sont conservés dans Natio V4, dont les
outils ne permettent pas l’export/transfert de secrets. Aucune extraction directe
ni nouvelle infrastructure fournisseur. Les services MCP peuvent être découverts
sans pour autant disposer d’une connexion fournisseur fonctionnelle.

Plan : sauvegarder la configuration privée, réutiliser les raccordements existants,
créer seulement les clés client manquantes et les transmettre directement de
serveur à serveur, découvrir et vérifier les outils. Préserver les sélections
existantes et la limite runtime32 ; raccorder un service n’active pas toutes ses
mutations automatiquement. Renommer les métadonnées des clés existantes avec
client/service et usage privé/récupération, sans changer leur valeur ni les révoquer.

Réception : identité du compte vérifiée aux deux extrémités,12 services raccordés
hors WhatsApp, catalogue découvert et état exact conservé ; aucun secret dans les
preuves. Absence de doublons, WhatsApp et credentials antérieurs inchangés, sessions
techniques révoquées. Documenter séparément les jetons fournisseurs non transférables
et ne pas les déclarer configurés. Reprise via reçus privés et rollback métadonnées.
