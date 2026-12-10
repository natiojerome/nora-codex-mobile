# Lecture des instructions — auto-revue du 10 décembre 2026

Les fiches Skills ne montraient que leur description. La personnalité des
spécialistes était tronquée et sa consultation exigeait d’ouvrir l’édition.

## Résultat

- Skills des spécialistes : instructions complètes dans la fiche, avec copie.
- Skills installés : lecture du SKILL.md complet, chargement, erreur et réessai.
- Profils agents : personnalité complète, rôle détaillé et skills sélectionnés
  lisibles sans ouvrir un formulaire. Chaque texte peut être copié.
- Nora : lecture du texte de personnalité personnalisé actif, avec respect de
  l’héritage profil/projet/conversation. Le style de base est signalé lorsqu’il
  n’y a pas de personnalisation ; le socle technique serveur reste privé.

Le contenu métier des skills et les définitions de rôles ne sont pas réécrits.
L’activation, les permissions et la sauvegarde restent sur leurs parcours existants.

## Contrats et contrôles

GET /ui/skills/content?workspace=…&id=… passe par le port NativeSkills et le client
Unix profilé. Seuls les identifiants découverts du catalogue sont acceptés.
La lecture est limitée au home autorisé et au workspace demandé : la racine
commune des workspaces ne permet pas de lire celui d’un autre projet.

Ouverture sans suivi du lien final, vérification du descripteur /proc/self/fd,
fichier régulier sans lien dur, lecture bornée à 256 Kio, UTF-8 strict et contrôle
de changement avant/après lecture. Aucun chemin arbitraire transmis par le client.
Une capacité de lecture absente produit une erreur explicite.

Le navigateur échappe le texte et ne l’exécute pas comme HTML. Un élément code
préserve les sauts de ligne initiaux dans pre, y compris à la copie. Le contexte
de compte, de catalogue et de fiche est revérifié après une réponse asynchrone.
Le contrat /personas reste inchangé ; les tests de confidentialité du socle serveur
sont conservés. Une erreur de relecture retire l’ancienne prévisualisation.

## Qualification

Types et 790 frontières, formatage et build passent. Suite complète : 164 tests
réussis, 1 SQL optionnel ignoré. Nouvelle couverture de lecture : octets UTF-8,
identifiant inconnu, sortie de racine, autre workspace, taille, UTF-8 invalide,
liens durs, authentification, origine et requête fermée. Aucun appel turn/start ni
écriture de configuration native pendant ces lectures. PostgreSQL : 35 tests sur
une base temporaire dédiée à nora-tests, supprimée après exécution.

Les parcours d’édition existants Agents et Personnalités passent sur fixtures.
Sur le compte réel, lecture et copie comparées au texte complet à
320/390/768/1440 px : skill de facturation, personnalité et rôle d’Alma, skill depuis
son profil, personnalité active de Nora et un SKILL.md installé (catalogue de cinq
skills). Aucun formulaire d’édition ni écriture métier nécessaire.

Injection contrôlée d’un HTTP 503 : erreur puis réessai réussi. Une réponse retardée
ne remplace pas une autre fiche. Texte HTML malveillant affiché littéralement.
Nom long, mot sans espace et sauts de ligne initiaux contrôlés, copie exacte et
absence de débordement horizontal. Captures relues visuellement. Le 503 injecté
produit l’erreur console attendue ; aucune erreur JavaScript pendant le parcours.
Les refus 401/403/400 sont également vérifiés sur l’origine réelle.

Aucun appel LLM réel. Ces essais qualifient la consultation, pas la qualité métier
des skills ni l’efficacité des agents.

## Publication

Release instruction-viewer-20261210 : web, broker natif et assets ; API et worker
restent actifs. Verrou d’admission commun file/voix maintenu pendant le remplacement,
aucune mission active ou en attente ; anciennes releases conservées pour retour.
Les artefacts backend copiés correspondent aux fichiers construits et testés.
Aucune migration de données. Sauvegardes compte et base chiffrées, archives lisibles ;
aucune nouvelle qualification de restauration intégrale revendiquée.

[Preuves techniques](../qualification/instruction-viewer/checks.json),
[vérification réelle](../qualification/instruction-viewer/live-browser.json) et
[cas limites](../qualification/instruction-viewer/edges.json).
