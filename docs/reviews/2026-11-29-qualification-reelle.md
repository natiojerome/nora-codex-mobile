# Auto-revue — campagne réelle après connexion

Périmètre : QUALIFICATION-CONVERSATIONS-REELLES. Vérifications réalisées par
l’auteur, pas une revue indépendante. Aucun appel de génération LLM.

## Défauts rencontrés et corrections

Le premier runner lisait l’état HTTP immédiatement après un clic asynchrone,
avant la fin du POST. Il attend désormais « En pause » avant de vérifier la base.
L’inspection du contrat a aussi révélé un vrai défaut produit : POST perdait
`authorized` alors que GET le fournissait. Correction et régressions dans
2026-11-29-autorisation-publication.md, commit 28d1d15, déployé et revérifié.
Le premier fil QA vide a été archivé et nettoyé localement ; initial-run.json
conserve ce résultat rouge et le nettoyage au lieu de le présenter comme réussi.

## Ce que prouve le test réel

Le navigateur authentifié crée un fil QA **vide**, consent et active sa copie.
Le worker déployé crée effectivement le fil MCP. Pause, reprise et rechargement
conservent le même UUID et l’autorisation. Aucune fausse mission en production.

Le même reçu create est rejoué depuis une base locale jetable avec les classes
déployées. Les messages sont synthétiques, les requêtes MCP sont réelles. Une
réponse HTTP est perdue après commit user, puis après commit finish ; les requêtes
figées et le nouveau pool retrouvent les reçus, sans doublon (deux messages pour
le premier échange). Un bail distant à 1s, dans la fixture seulement, expire
réellement ; le publisher remplace le tour sans répéter l’entrée. Le produit
conserve son bail normal de 120s. La pagination conserve le préfixe malgré un
append concurrent QA. Une nouvelle publication détecte la séquence étrangère
et s’arrête avant sa réponse, sans écraser les messages. Six messages attendus,
dont l’entrée partielle explicitement documentée par la spec, puis archivage.
Ils sont relus dans la véritable UI Nora. La pause du publisher de production
évite de faire concourir les deux bases sur ce fil QA.

## Isolation et nettoyage

UUID/titres QA liés dès le départ ; requêtes navigateur d’écriture bornées à ce
fil et logout. Aucune route de soumission LLM autorisée. Clés MCP et cookies en
mémoire/stdin, aucun secret en fichier de rapport, URL ou argument de commande.
Base PostgreSQL locale jetable en tmpfs, conteneur supprimé en finally. Suppression
locale seulement si UUID/titre/workspace connus, zéro mission, copie en pause et
pas de bail actif. Les sessions QA sont révoquées même en cas d’échec.
Le MCP ne fournit pas de suppression physique : **deux fils QA distants restent
archivés** (premier essai vide et essai complet), sans message utilisateur existant
modifié. Le nettoyage ne se fait jamais par une recherche vague sur un titre.

## Couverture générale et limites

49 tests backend, 15 PostgreSQL isolés, 13 suites navigateur ; cinq sondes natives
Codex dans des HOME jetables sans génération. Quatre connexions MCP authentifiées,
valeurs du Coffre non lues. Mémoire réelle create/update/revisions/rejeu/forget et
fiche Projets relue ; personnalité de conversation écrite/relue puis supprimée,
source inaccessible à l’UID moteur. Whisper transcrit le WAV synthétique et sa conversion WebM/Opus par la
route HTTPS réelle ; le fichier est immuable, borné et vérifié par SHA-256.
Les vérifications HTTPS générales et les empreintes des assets passent aussi.
Les tests ne qualifient pas le micro physique/lecture audio du téléphone, une
conversation vocale temps réel ou une nouvelle génération de modèle. L’import
et la reprise depuis un autre harness restent à développer.
