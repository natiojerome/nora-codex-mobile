# Auto-revue — bibliothèque du compte

Bibliothèque MCP indépendante, acteur issu du bearer du compte. Identités d’artefacts
stables distinctes des chemins Codex ; manifestes immuables après dépôt des octets,
reçus et révisions. File privée sur disque, confirmation après acquittement uniquement,
réconciliation au démarrage et après modification UI, balayage périodique 60 s.
Le transport conserve ses quatre admissions ; découvertes gérées par lots de deux.

La restauration valide/cache les fichiers avant mutation, publie un point de retour,
lie l’aperçu à l’empreinte locale et journalise chaque élément. Conflits explicites,
reprise des reçus et arrêt d’un travail échoué. Les packages sont préparés hors du
dossier de découverte, sous la même admission idle que l’activation Codex. Ressources,
binaires et bits exécutables préservés ; aucun script lancé. Les projets sont reliés
aux marqueurs possédés et vérifiés, jamais adoptés par UUID seul. Les instructions
agents et leurs associations sont restaurées atomiquement par profil avec reçu SQL.
Les droits d’exécution actuels sont conservés. Les commentaires des personnalités MD
sont préservés. Aucun auth.json, token, réglage fournisseur ni session native dans
les contenus portables. Les archives d’exploitation privées restent distinctes.

Contrôles : check/build/format, suite 142 tests (141 passent, un PostgreSQL opt-in),
34 contrôles PostgreSQL sur conteneur temporaire supprimé. Parcours navigateur
320/390/768/1440, aucun débordement horizontal/erreur JS, sélection/remplacements,
point de retour, ZIP exact, non-régression des onglets. Qualification moteur natif
sans génération, puis deux bases et deux homes vierges, même compte du vrai MCP
HTTPS : égalité complète des captures avant/après, agent archivé, associations,
identité, Markdown brut, binaires, désactivation et répétition idempotente. Conteneur,
homes, comptes et credentials synthétiques retirés. Voir docs/qualification/library.

Limites explicites : profils d’installation et de projet, pas les overrides propres
à une conversation. Les packages natifs suivent le validateur existant (32 fichiers,
512 Kio/dossier, 256 Kio/ressource, SKILL.md 64 Kio). Les skills intégrés à Nora sont
sauvegardés mais leur restauration requiert une version compatible. Pas de fusion
automatique entre installations. Les sauvegardes ne sont pas supprimées avec un
fichier local. Le cache local peut être reconstruit depuis le compte ; seuls les
aperçus/travaux récents et les blobs utiles restent dans le cache applicatif.

Revue effectuée par l’agent d’implémentation, pas de revue indépendante revendiquée.
Nora publié après sauvegarde chiffrée hors machine et contrôles décrits ci-dessous.

Complément de revue : la preuve de possession d’un projet est résolue par le
collecteur web via le courtier natif ; l’API conserve les personnalités dans le
dossier privé du compte et vérifie l’identité calculée de son workspace. Elle
n’obtient aucun accès au socket d’administration natif. La qualification de
restauration inclut un skill et une personnalité de projet. Le navigateur conserve
l’ID d’envoi après une réponse perdue, permet de retrouver le dernier point de retour
et refuse un ZIP dont le téléchargement aboutit après déconnexion. Un reçu de
travail annulé ne peut pas relancer une ancienne restauration.

## Publication vérifiée

API, worker, courtier natif et passerelle web publiés ; Caddy sert le frontend via
son lien distinct /var/www/neo-nora, changé atomiquement après préparation du build.
Graphe de dépendances runtime réutilisé après comparaison des versions/intégrités ;
les changements du lockfile concernent une déclaration fflate déjà installée et un
outil de build, sans changement runtime. Aucun profil AppArmor/seccomp ni service
existant supprimé. Données /etc/nora, /var/lib/nora et volumes préservés.

La clé library a été liée uniquement à l’installation et au propriétaire actif
vérifiés, sans afficher de credential ni réactiver une connexion volontairement
coupée. Première sauvegarde automatique acquittée : 15 éléments et 15 ressources
uniques vérifiées par empreinte sur le vrai MCP. Contrôle HTTPS du navigateur à
390/1440 px : liste et aperçu, aucun débordement/erreur JS, une version de modules,
onglets sans rechargement du document, aucune écriture de contenu. Credential
navigateur temporaire révoqué. Version frontend : e5fa63ea82c20d04b2e8.

Le rollback conserve les anciens releases et la liaison de compte préalable dans
l’archive chiffrée d’exploitation. Un ancien parser ne lit pas la liaison version 2 :
restaurer ensemble release compatible et liaison précédente si un rollback devient
nécessaire. Cette archive d’exploitation n’est jamais proposée comme export de
bibliothèque au navigateur. Les reçus privés temporaires et SQL en clair sur tmpfs
ont été retirés après vérification de la copie chiffrée hors machine.
