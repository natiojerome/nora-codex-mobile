# Qualification réelle de deux conversations — 11 décembre 2026

Demande : même petit projet avec OpenAI et OpenRouter, conversations persistantes.
OpenAI via abonnement ChatGPT/Codex connecté ; API OpenAI séparée non configurée.
OpenRouter : modèle explicitement annoncé gratuit, tarifs prompt/completion/request
vérifiés à zéro. Routes des spécialistes héritées, aucun repli payant autorisé.

## Scénario

Deux projets dédiés, une CLI todo Node sans dépendance, commandes add/list/done/remove,
JSON persistant, entrées invalides refusées, tests node:test et README français.
Nora répartit réalisation et tests indépendants, puis vérifie leur intégration.
Une tentative par soumission ; aucune écriture externe métier, aucun déploiement
ou achat par les modèles. Reprendre les mêmes IDs après diagnostic, jamais recréer
les projets pour masquer un échec. Conserver traces, refus et reprises.

## Défauts constatés avant génération

Une ancienne demande YOLO d’exemples de chat, erreur fournisseur du 8 décembre,
bloquait globalement la file. Transcription native : 14 événements, zéro appel
d’outil. Réconciliation annulée documentée, historique conservé.

Les deux nouveaux projets échouent à thread/start avant tout turn/start : sandbox
incapable de créer .codex car les répertoires sont root:engine 0750. Le broker
n’attribuait pas le propriétaire moteur au compte historique, contrairement aux
comptes provisionnés. Correction : transmettre layout.uid également pour ce
compte. Conserver marqueur d’identité au propriétaire de la racine, AGENTS.md et
répertoire au moteur, modes 0750/0640 et sandbox existant inchangés.

## Réception et plan

1. Qualifier sous deux UID avec le vrai moteur, sans génération : ancien dossier
   non inscriptible, préparation vérifiée/idempotente, propriétaire attendu,
   marqueur protégé, AGENTS conservé, thread/start workspace-write réussi.
2. Contrôles TS/format/build/tests ; publier le broker sous verrou d’admission,
   anciens artefacts conservés. Réparer uniquement les deux contextes de test via
   leur parcours officiel de préparation, aucun balayage/migration de dossiers.
3. Vérifier zéro checkpoint/outil/fichier avant échec, reprendre via API versionnée
   et clé idempotente. Tester délégation, fichiers et vraies commandes, puis
   conserver dans l’app les deux conversations et un bilan honnête par fournisseur.

## Passage de relais imposé par le runtime

Observation réelle : OpenRouter accepte nora_delegate mais poursuit raisonnement
et commandes natives pendant que les enfants attendent ; la consigne seule ne
suffit pas. Un outil applicatif peut demander une fin de tour contrôlée sur son
résultat. Seul un lot explicitement accepté déclenche ce contrôle ; un refus
reste rendu au modèle pour correction. Le moteur répond à l’outil, refuse tout
nouvel appel dynamique du tour et interrompt le tour natif. L’accusé d’interruption
ou la notification terminale permet de rendre la main ; une fermeture transport
sans accusé reste une erreur, sans annoncer de succès.

Le worker utilise ensuite le lot durable existant, sans nouveau plan ni nouvelle
permission. Le marqueur interne de relais ne devient pas une réponse utilisateur.
Tester acceptation sans message final, refus, appel tardif bloqué et interruption
avant réception du résultat turn/start. Appels externes d’issue inconnue restent
soumis à réconciliation. Aucun élargissement de sandbox ni de droits.

## Compatibilité des tests Node dans le sandbox

Diagnostic sans appel modèle : spawnSync avec tubes peut rendre EPERM malgré un
processus enfant exécuté ; la trace native montre shutdown/setsockopt refusés par
le filtre réseau. Pas de modification de seccomp, AppArmor ou du réseau. Capture
stdout/stderr via descripteurs de fichiers du workspace, puis lancement
`node --test --test-isolation=none` : reste dans le même sandbox. L’isolation du
runner Node est distincte du sandbox de sécurité. Qualifier ce chemin avec un
home isolé et un canari toujours illisible ; documenter la commande exacte.
Le modèle doit adapter les tests, pas ignorer result.error ni annoncer un succès
sur le seul code de sortie. Le premier modèle OpenRouter (Nemotron gratuit)
ayant aussi dépassé le délai sur un enfant, essai conservé puis annulé après
vérification des effets locaux. Reprise dans le même fil avec Gemma 4 26B gratuit,
pricing à zéro revérifié, sans route payante.

## Essais fournisseur bornés et budget existant

Les trois essais gratuits (Nemotron Ultra, Gemma 4, Nemotron Lightning) restent
tracés : délais dépassés sur spécialistes ou limitation de débit. Ils ont été
arrêtés puis réconciliés après inspection des effets locaux, sans repli implicite.
Une nouvelle soumission explicite dans le même fil sélectionne Haiku 4.5 : refus
HTTP 402 avant génération, réservation de 64 000 tokens supérieure au crédit
fournisseur disponible. Zéro outil et zéro usage enregistré ; essai annulé.
Le plafond de clé mensuel (3 USD disponibles initialement) est distinct du solde
crédits du compte. Il n'a été ni augmenté ni rechargé.

Dernier essai annoncé : Gemini 2.5 Flash Lite via OpenRouter, outils disponibles,
tarifs API vérifiés 0,10 USD/M entrée et 0,40 USD/M sortie. Même projet, même fil,
modèle hérité par les spécialistes, aucune bascule automatique. Mesurer l'usage
réel avant/après ; ne pas présenter le plafond de clé comme un plafond absolu
incluant les requêtes déjà en cours. Aucun achat ni changement de droits.

Le passage de relais est testé avec commande native en cours, commande tardive,
réponse d'outil retardée par la persistance, appel avant turn/start, refus et
perte d'accusé. La réponse de l'outil doit précéder l'interruption ; une commande
native en cours doit finir avant clôture, sinon résultat inconnu à réconcilier.

## Reprise exclusivement gratuite demandée par Jérôme

Après le bilan, Jérôme demande explicitement de réessayer avec du gratuit.
Reprendre le fil/projet existant, historique conservé. Sélectionner une entrée
`:free` du catalogue actuel avec tools et endpoint Responses, contrôler que tous
les postes tarifaires publiés sont nuls avant soumission. Aucun repli payant,
aucun achat ou changement de clé/plafond. Nouveaux essais bornés, arrêt/réconciliation
si issue inconnue ; ne pas assimiler une délégation acceptée à un projet terminé.
Valider indépendamment les fichiers dans le même sandbox après une vraie réponse
finale ; conserver un résultat honnête si la variante gratuite est indisponible.

Réception de cette reprise : Muse Ember 1.1 :free, Léa puis Milo réussis, synthèse
Nora terminée, sept tests relancés indépendamment avec exit0 dans nora_workspace.
Aucun surcoût observé (usage journalier avant/après identique), même projet et
conversation après rechargement. Fiche projet et bilan mis à jour, blocage de
qualification levé sans achat ni modification des droits.
