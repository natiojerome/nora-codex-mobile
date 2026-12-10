# Spécialistes et catalogue de capacités — 10 décembre 2026

Finalité : une méthode commune aux LLM capables d’appels d’outils, sans injecter
les170 contrats MCP à chaque tour et sans rendre la délégation obligatoire.
Nora reste seule interlocutrice. Les tests ne certifient pas tous les modèles.

État réel : quatre spécialistes maximum par lot ; réglages/personnalités/skills
portables et snapshots durables. Les enfants n’ont aucun outil MCP. Nora reçoit
le catalogue complet ; les droits sont vérifiés dans le broker avant chaque appel.

Plan :
1. Catalogue applicatif indépendant du fournisseur : rechercher, consulter un
contrat, lire, exécuter. Identifiants stables, révision du contrat obligatoire,
validation JSON Schema sans coercition et réponses bornées. Les écritures ont
un UUID d’opération stable, reçu/reprise existants ; aucune répétition d’issue inconnue.
2. Fournir ce catalogue à Nora et aux spécialistes, avec64 appels maximum par
exécution au lieu de12 afin de couvrir recherche/consultation/exécution. Les
budgets, concurrence, annulations et restrictions de la mission restent applicables.
3. Ajouter une sélection de services MCP par spécialiste dans Outils et skills.
La délégation fige l’intersection des droits du parent et du périmètre spécialiste.
Une révocation ultérieure reste effective ; un nouveau droit ne s’ajoute pas à un
lot déjà planifié. Anciens enfants sans snapshot : aucun nouveau droit.
4. Ajouter Comptabilité, Messagerie et Infrastructure via manifestes/AGENTS.md/skills
portables ; conserver les spécialistes dev. Rôle et modèle indépendants.
5. Tester catalogue/validation, faux serveurs stateful, profils, snapshots/reprise,
révocations, scopes/lecture seule, formats mobiles et catalogue natif sans génération.
Publier web/worker/catalogue/statique avec backups privés et rollback ; synchroniser Git.

Les réglages d’outils ne créent ni clé ni connexion et ne donnent aucun droit
supérieur à ceux du compte. Ils ne sont pas réactivés depuis une sauvegarde de
profil. Les connexions WhatsApp, les jetons fournisseurs et les données restent inchangés.
Les tâches automatiques restent limitées aux lectures historiques prévues.
Les spécialistes n’ont pas accès aux outils administratifs locaux de Nora.
Erreurs explicites : contrat inconnu/modifié, paramètres invalides, droit retiré,
service non raccordé, résultat tronqué ou action nécessitant réconciliation.
Critères : même protocole pour les fournisseurs configurés ; catalogue réduit,
missions spécialisées exécutables via MCP et visibilité exacte des limites ;
aucun achat/envoi/émission réelle pour qualifier, aucun appel LLM payant implicite.

Contrat interne persistant : toolGrantVersion=1 et toolGrants[{name,revision,
service,access}]. Seule cette version est reconnue ; versions absentes ou inconnues
ne donnent aucun nouvel accès. toolServices est une restriction enregistrée dans
les overrides du compte, pas une clé ni une autorisation du fournisseur.
