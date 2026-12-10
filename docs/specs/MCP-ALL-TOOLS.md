# Activer tous les outils MCP — 10 décembre 2026

Décision : Jérôme autorise tous les outils des services du compte, hors WhatsApp.
Retirer le plafond global32 et aligner la sélection par serveur sur le catalogue
existant300. La limite de découverte300 et les contrôles de droits, projet,
politique lecture seule, empreinte et reçu idempotent restent applicables.

Plan : corriger validation HTTP/stockage/catalogue et message UI ; qualifier
plus de32 outils sur plusieurs connexions, persistance/rechargement et appels
sans modèle réel. Déployer web/worker réversiblement puis sélectionner tous les
outils des12 services MCP de natio.jerome@gmail.com via API authentifiée.
Les deux connexions WhatsApp et les secrets restent inchangés. Hetzner/OVH sont
raccordés mais leurs accès fournisseur restent à saisir dans le portail privé.

Réception : tous les outils découverts du compte sont sélectionnés hors WhatsApp,
le broker rend le catalogue complet sans MCP_LIMIT, lecture seule et portées
continuent de filtrer. Pas de mutation fournisseur pour tester. Sauvegardes privées
avant/après, aucune exécution modèle réelle, contrôles et auto-revue documentés.
