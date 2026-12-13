# MCP local Caddy — auto-revue du 13 décembre 2026

Revue effectuée par l’agent implémenteur, pas une revue indépendante.

Constat initial : module @nora/reverse-proxy dans le monorepo, deux outils MCP
réels. Les unités historiques étaient installées mais leurs observateurs étaient
arrêtés/désactivés, sans socket actif ni pont vers le moteur actuel. L’accès admin
Caddy par terminal ne constituait pas une connexion de ce module. Le catalogue
MCP UI ignorait les modules locaux et ne montrait que les connexions HTTP.

Correction : génération d’un catalogue format1 par tools/list du SDK réel lors
du build. Identité/description/annotations issues du module, pas de copie de noms
dans la vue. Sans réponse valide, échec de build ; pas de données de secours.
Lecture privée /ui/mcp/local, séparée des connexions/grants des comptes. Carte
Caddy consultable dans MCP et mêmes outils dans Outils/recherche/détails.
Statut not_exposed, exposed=false, libellé Non raccordé. Aucun alias modèle,
contrôle Connecter/Exécuter ou route d’appel. La lecture/proposition du module
n’a pas été activée et aucun observateur privilégié n’a été installé.

Revue : métadonnées sans chemins/commande/secret/config Caddy brute ; origine et
session obligatoires ; erreurs expurgées et séparées des catalogues distants.
Une panne de l’inventaire distant ne masque pas Caddy. Une panne du catalogue
local n’efface pas les outils applicatifs. Texte et attributs HTML échappés,
réponses asynchrones ignorées après changement de génération/profil. Les filtres
Essentiels/Facultatifs restent cohérents : le module local est facultatif.
Aucun appel des outils de Caddy pendant la découverte ; pas de modification
Caddy, route, certificat ou droit système. Les requêtes d’inventaire sont des
lectures de métadonnées ; elles ne certifient pas un Caddy/runtime/HTTPS sain.

Qualification : comparer catalogue et SDK stdio réel avec socket inexistant,
API authentifiée/origine/refus POST503expurgé, UI320/390/768/1440 deux vues,
recherche/détails/pannes indépendantes ; régressions MCP unifié et capacités,
PostgreSQL temporaire dédié pour la tranche API. Preuves dans
output/qualification/local-caddy-inventory-2026-12-13 et qualification/ui/local-caddy.
Le catalogue expose ce qui est déclaré dans le module livré, pas ce qui est
utilisable par un modèle. Aucune mutation Caddy n’est revendiquée comme disponible.

La régression capacités utilisait encore des fixtures antérieures aux contrats
actuels : ressource conversation, availableSkills du catalogue équipe et lecture
du contenu SKILL.md. Fixtures alignées, sans modification de l’implémentation
Skills ni suppression des assertions de séparation/recherche/navigation/course.
Le détail natif vérifie désormais le contenu effectivement lu plutôt qu’un ancien
texte générique de disponibilité. La suite complète repasse, zéro erreur JS.

Contrôles prépublication : 211 tests unitaires réussis/1 SQL opt-in ignoré,
39 tests PostgreSQL temporaires réussis, types839frontières/build et format.
Trois suites UI (local Caddy, MCP unifié et capacités), deux vues/quatre formats,
catalogue généré comparé au véritable SDK avec observateur inexistant. Aucune
génération modèle ni appel proxy_status/proxy_plan pour cette qualification.

Publication local-caddy-inventory-20261213 : quatre services applicatifs actifs,
porte d’admission tenue et aucune mission active à l’échange ; aucune migration.
HTTPS réel sur les deux vues à320/390/768/1440, filtres et outils, bundles identiques
aux artefacts.14connexions et réglages d’accès conservés ;93fichierscompte/config/Caddy
comparés inchangés ;PIDCaddy identique, aucun rechargement. SessionQA révoquée,
zéro modèle et aucune écriture métier ou serveur Caddy. Rollback conservé.

Sauvegardes état/SQL avant et après chiffrées hors hôte, déchiffrées et entièrement
relues (incluant /etc/caddy), sans archive claire persistée dans le workspace.
Capture réelle390relue : statut non raccordé et absence d’alias clairement visibles.

Correction historique après inventaire systemd : les observateurs avaient déjà
été installés et qualifiés le 27 novembre ; ils sont aujourd’hui arrêtés. Le présent
lot n’en a installé ni activé aucun. Voir [l’audit d’état réel](LOCAL-MCP-STATE-2026-12-13.md).
