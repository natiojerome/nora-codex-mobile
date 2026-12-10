# Spécialistes et catalogue — auto-revue du 10 décembre 2026

Revue par l’agent ayant implémenté, pas une revue indépendante.
Contrat : ../specs/SPECIALISTS-TOOL-CATALOGUE.md.

## Architecture livrée dans le code

Une interface applicative commune recherche/contrat/lecture/écriture remplace
l’injection des contrats MCP complets. Elle reste indépendante du fournisseur.
Nora conserve ses outils de délégation et saisie privée. Les spécialistes passent
par le même catalogue, avec leur périmètre MCP. Les commandes natives restent
encadrées par le sandbox existant ; aucune nouvelle permission Unix.

La recherche est déterministe, bornée et normalise accents, pluriels et termes
courants français/anglais. Le détail fournit le JSON Schema et une révision ;
exécution refusée avant consultation ou si révision/type d’exécution incorrect.
Ajv déjà présent via Fastify est déclaré directement avec ajv-formats, versions
épinglées/MIT ; validation sans coercition/default/suppression de propriétés,
sans résolution réseau, dialectes7/2019/2020 et cache borné256 contrats.

Les écritures conservent leur UUID d’opération dans le reçu broker, même après
un autre appel natif. Erreurs structurées renvoyées en échec au moteur. Une issue
inconnue reste un état à réconcilier ; pas de rejeu automatique. Résultats bornés,
troncature explicite, trace de la cible réelle et marqueur d’effet externe préservé.
Budget64 appels dynamiques, arrêt explicite au dépassement (pas une boucle de retry).

Droits persistés avec toolGrantVersion=1 : alias/révision/service/lecture-écriture,
intersection des autorisations du parent et du périmètre du spécialiste au plan.
Un ajout ou une élévation ultérieurs n’élargissent pas un lot déjà figé. Révocations
du compte via broker et du spécialiste via relecture avant appel restent effectives.
Ancien enfant sans contrat/version reconnue : aucun nouvel accès. Les tâches
automatiques conservent leur restriction aux lectures historiques. Les sauvegardes
de profils ne réactivent pas les permissions ; les sélections courantes sont préservées.

Alma/Comptabilité, Jules/Messagerie et Adam/Infrastructure s’ajoutent aux sept
spécialistes dev depuis le manifeste et les AGENTS.md/SKILL.md portables. Services
réglables dans Outils et skills, dans le même éditeur ; aucune connexion créée.
Les modèles et leur routage restent distincts des rôles et permissions.

## Vérification

npm ci, générateur10 profils/10skills, types/789 frontières, formats/build44routes
et164 tests passent (163 succès,1 suite SQL opt-in ignorée). PostgreSQL isolé :35
contrôles passent, conteneur sans réseau externe supprimé. Deux suites UI SDK
passent : CRUD/perte de réponse/CAS/profils, réglages MCP persistés et quatre formats.
Les trois nouveaux skills passent le validateur Agent Skills.

Cas ciblés : grand catalogue, recherche naturelle et filtre local, contrat consulté,
UUID/révision/arguments invalides, interfaces lecture/écriture, reçu SDK rejoué une
seule fois, intention différente refusée, effets inconnus, droits retirés/en cours,
contrat changé, hausse d’accès bloquée, budget64, sorties volumineuses et snapshots
PostgreSQL. La première attente de test d’équipe a été adaptée au nouveau champ
explicite toolServices ; les vérifications de droits ont été renforcées en auto-revue.

Publication effectuée : nouvelles releases API/web/worker, liens et ancien statique
conservés pour retour arrière ; aucune migration SQL, aucun profil natif modifié.
Les credentials, IDs,14 connexions et sélections d’outils ont été comparés identiques
avant/après, WhatsApp inclus. Backups SQL/état chiffrés avant/après hors nora-dev,
flux intégralement déchiffrés/relus ; pas de nouvelle restauration SQL revendiquée.

Qualification déployée sur le compte réel :10 spécialistes,180 capacités MCP
(dont10 WhatsApp déjà sélectionnées),8 outils de pilotage pour Nora,4 pour Alma,
74 capacités autorisées dans son périmètre Facturation/Projets/Bibliothèque.
Tous les contrats réels compilent ; recherche naturelle de facture et lecture
billing_help via le catalogue spécialisé réussies. Codex natif accepte les deux
jeux de contrats dans un HOME isolé, sans turn/start : aucune génération réelle.
JSON de description mesuré :171356 octets pour le catalogue MCP brut,3661 pour
les8 contrats de pilotage ; ce n’est ni une mesure de tokens ni un benchmark LLM.
Le contexte de compte asynchrone a été corrigé dans le script de qualification
avant rejeu ; aucun défaut produit associé.

HTTPS réel320/390/768/1440 : trois nouveaux profils visibles, services d’Alma
correctement cochés et aucun débordement/erreur JavaScript. Image320 relue ; trois
assets changés correspondent au build. Session technique révoquée et artefacts
PG temporaires supprimés. Une révocation avant appel bloque l’envoi ; une opération
déjà envoyée conserve son reçu et peut demander une réconciliation.
Pas de promesse universelle par modèle ; aucune génération réelle, facture émise,
e-mail envoyé, ressource fournisseur modifiée ou nouvelle dépense pour ces tests.
Les connecteurs externes hors services reconnus restent consultables par Nora,
mais leur sélection par spécialiste n’a pas encore de contrôle dédié dans cet éditeur.
