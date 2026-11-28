# Lot 3 — création et import de skills portables

## Périmètre

Depuis Skills : créer un SKILL.md (nom, description, instructions) ou importer un SKILL.md
et ses ressources locales. Aperçu avant installation, portée Installation ou Projet courant.
Le projet courant doit être un workspace dédié déjà préparé (marqueur compte/projet).
Fichiers standards conservés octet pour octet ; pas de registre propriétaire d’instructions.
Pas d’import Git/URL/ZIP, installation de dépendances, génération LLM, écrasement, édition
ou suppression d’un skill existant dans ce lot. Les scripts importés ne sont pas exécutés.

## Contrats et limites

Port SkillPackages distinct du catalogue natif : preview(input), install(input+digest+operationId).
Input = workspace, scope (installation/project), files(path,base64). Racines choisies par
le serveur : CODEX_HOME/skills ou workspace/.agents/skills. Aucun chemin absolu fourni.
Un dossier conteneur importé est retiré par le navigateur, le dossier final porte le name
frontmatter. API stricte, propriétaire/origine contrôlés, broker Unix privé borné.

Maximum 32 fichiers, 512 Kio au total, 256 Kio par ressource et 64 Kio pour SKILL.md.
Chemins relatifs ASCII portables, sans segments cachés, traversal, backslash, doublon
insensible à la casse, collision fichier/dossier ni encodage base64 non canonique.
SKILL.md à la racine, UTF-8 valide, frontmatter YAML réel : name 1–64 caractères minuscules,
chiffres/tirets sans double tiret, description non vide ≤1024, corps non vide. Champs
standard optionnels conservés. YAML borné, doublons/aliases/tags inconnus refusés.
La validation structurelle ne certifie ni les instructions, ni leurs dépendances/outils.

Aperçu : nom, description, Markdown, manifest de tailles/empreintes, portée et digest liant
exactement destination et fichiers. Installation seulement avec ce digest inchangé.
Garde commune aux mutations moteur : file au repos, pas de nouvelle permission d’exécution.
Nom existant dans le catalogue courant ou dossier existant → refus, aucun remplacement.

Reçu privé durable par operationId et empreinte. Répéter la même opération réconcilie
un résultat inconnu ; autre contenu avec le même ID → conflit. Dossier réservé exclusivement,
propriété et inode vérifiés ; ressources écrites sans remplacer, SKILL.md publié en dernier.
Une reprise peut compléter les fichiers manquants de sa propre réservation si les fichiers
présents correspondent exactement. Un fichier/dossier inattendu bloque la reprise.
Relecture native après publication ; absence de découverte ou panne après écriture →
OUTCOME_UNKNOWN, conserver la même opération pour vérifier, sans nouvel ID automatique.

## Interface

Design Onde conservé : FAB Ajouter, choix Créer/Importer dans un overlay ; formulaires,
aperçu puis installation. Recherche/filtres restent fixes. Choix de portée explicite,
Projet disponible seulement depuis un fil projet. Import dossier quand le navigateur
le permet ; import de fichiers individuels en secours, notamment SKILL.md sur mobile.
Chargement/erreur au sein du dialog, saisie conservée, double soumission bloquée.
En quittant la vue/déconnexion, overlay fermé et contenu privé retiré de mémoire.
Une réponse tardive ne rouvre pas l’overlay et ne change pas la conversation active.

## Réception

Validation YAML et chemins adverses, bytes conservés, concurrence/busy, doublons,
reprise après publication partielle/inconnue et conflits d’opération. HTTP/Unix avec
cookie/origine/propriétaire, aucun chemin interne retourné. Vrai Codex en HOME temporaire :
création/import découverts dans les bonnes portées, autre projet inchangé, zéro turn/start.
PostgreSQL isolé après changement API ; régressions UI plus formulaires/aperçu/import,
mobile/desktop, erreur et reprise sans doublon. Vérification déployée en lecture seule ;
écritures de qualification uniquement dans un contexte temporaire supprimé ensuite.
