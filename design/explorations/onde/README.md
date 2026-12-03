# Onde — référence validée

Validé par Jérôme le 28 novembre 2026. Premier lot porté dans le produit connecté
à https://dev.natio.re/ ; contrat dans docs/specs/IMPLEMENTATION-ONDE.md.
Le lab ci-dessous conserve la référence de comparaison.

- Interface : https://dev.natio.re/lab/onde/
- Galerie des vues : https://dev.natio.re/lab/onde/gallery.html
- Contrat : EXPANSION.md et docs/specs/ONDE-VUES-COMPOSEUR.md.

## Périmètre

21 vues principales (conversation et plan compris), plus menu et prompts rapides.
Aujourd’hui, projets, détail projet, conversations, agents (12 personnages), skills,
prompts, personnalité Nora, fournisseurs/modèles, MCP, tâches récurrentes, flows,
file des runs, mémoire, fichiers, réglages, connexion, création de compte, fournisseur initial.
Le même HTML/CSS produit les captures et le prototype navigable, sans imagegen pour l’UI.

Entête unifié et fixe, recherche et filtres fixes, éléments de liste partagés,
création dans un overlay et FAB, navigation compacte groupée. Textarea pleine largeur
sans bouton intégré ; autogrow 48–160 px ; outils séparés dessous et prompts rapides.
Un prompt est ajouté au brouillon sans envoi ni perte du texte existant.

## Limites

Prototype isolé, sans backend ni appel LLM. Les métriques, noms de modèles et données
sont du contenu de composition. Pas de réponse artificielle après un envoi.
Le micro n’est pas ouvert et les actions externes expliquent leur indisponibilité au clic.
L’authentification reprend e-mail et mot de passe du produit, mais le champ mot de passe
reste désactivé et aucun secret n’est collecté. Aucune donnée de compte n’est stockée.
Les détails des connexions, permissions, skills et flows restent des étapes à spécifier
et raccorder après validation de la direction visuelle. Les intitulés des agents
restent des prénoms, sans spécialités assignées.

## Reproduire

Sur nora-dev, depuis la racine :

```sh
PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/onde/qualify.mjs
PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/onde/gallery.mjs
```

qualify.mjs vérifie six tailles, dont 320×568 et 390×500, géométrie,
header fixe, draft/focus dans les overlays, autogrow, prompts, modèle du fil,
recherche/filtres et absence d’API. L’alpha des douze portraits et icônes reste contrôlé.
gallery.mjs compose les planches à partir des captures réelles, sans réinterpréter les écrans.
Après publication isolée via deploy.py, live.mjs vérifie les empreintes HTTPS et les vues.
Preuves : qualification/ui/onde/browser.json et live.json.

Le produit connecté et les autres propositions restent inchangés. Les tests et
l’auto-revue ne valent pas validation esthétique ni prise en main sur téléphone physique.

### Évolutions du produit raccordé
La référence initiale reste conservée ici. Les corrections de navigation,
d’espacement et les contrôles d’exécution du 30 novembre sont documentés dans
[la spec opérationnelle](../../../docs/specs/YOLO-ET-NAVIGATION.md) ; captures
HTML/CSS dans qualification/ui/execution-navigation.

### Ajustements produit — 30 novembre 2026
Référence actuelle : docs/specs/LISIBILITE-ET-PROMPTS-MODAL.md. Conserver Onde ;
mode du fil en pictogramme, prompts en dialog, texte principal 16 px et métadonnées
12 px minimum. Avatar dans l’en-tête uniquement ; corps/footer pleine largeur.
Footer repliable sans scroll, modèle long sur ligne dédiée, tokens k/m. Les
maquettes historiques ne constituent pas un fallback du produit.

### Composition compacte et contexte projet
La spec docs/specs/COMPACT-ET-PROJET-DU-FIL.md remplace le retour à la ligne des
métadonnées par une ligne unique (modèle long en ellipse accessible). Icônes du
header : 40 px, SVG 20 px. Composeur exclusivement dans une conversation ; choix
projet/personnel en modal avant création, association ultérieure depuis les options.

Les dates des bulles sont maintenant JJ/MM HH:mm, sur la ligne du nom et des
commandes, selon docs/specs/DATE-COMPACTE-BULLES.md. Les dates des listes ne changent pas.


### 30 novembre — brouillons et corbeille des conversations
Un fil sans message envoyé reste un brouillon réservé pour conserver son ID et ses
réglages ; il est absent des listes et de la sauvegarde MCP. Premier envoi : le même
fil devient visible et synchronisé. Les copies MCP déjà liées mais toujours vides
sont archivées avec contrôle de version et vérification de lastSequence=0.
Suppression confirmée depuis la liste ou les options, corbeille serveur et
restauration. Aucun fichier projet effacé ; le MCP propose un archivage, pas un
effacement définitif. Envoi/retry/ancien lien ne ressuscitent pas un fil supprimé.
Les demandes en cours ou à réconcilier bloquent sa suppression.
Spec : docs/specs/BROUILLONS-ET-SUPPRESSION-CONVERSATIONS.md ; auto-revue :
docs/reviews/2026-11-30-brouillons-corbeille.md ; preuves :
qualification/ui/conversation-trash. Migration 009 additive, outbox durable CAS.


### 30 novembre — profils Nora séparés et connexions
Choix explicite : profils séparés plutôt que comptes différents par service. Le
profil actif est commun à cette installation ; changer demande le mot de passe
du compte cible et invalide l'accès des anciens cookies. Nouveau profil sans
historique ni adoption des copies d'un autre compte, workspace personnel distinct.
Sessions/missions/corbeille/événements/reçus et outbox cloisonnés par PostgreSQL RLS ;
le gateway dérive la portée du compte authentifié, sans accepter celle du navigateur.
Profil historique conservé ; personnalité, mode par défaut et accès outils par
profil ; prompts et brouillons navigateur séparés. Fournisseurs et skills natifs
restent communs et sont indiqués comme tels. Ce ne sont pas des tenants système :
un mode YOLO reste une permission administrateur sur la machine.
Connexions réorganisées par service, lecture Nora intégrée aux cartes Projets et
Mémoire ; déconnexion locale et reconnexion/renouvellement de clé par modal. Les
données distantes et les clés des autres applications ne sont pas supprimées.
La sauvegarde des profils inactifs attend leur réactivation.
Spec : docs/specs/PROFILS-ET-CONNEXIONS.md ; auto-revue :
docs/reviews/2026-11-30-profils-connexions.md.


### 1 décembre — séparation complète des profils
Le profil vient de la session navigateur : plusieurs navigateurs peuvent utiliser
des comptes différents en même temps. Le changement ne déconnecte plus les autres.
Une intention de compte est vérifiée contre le cookie pour refuser les écritures
d'un onglet resté sur l'ancien profil. La liste n'expose que les comptes déjà
authentifiés dans ce navigateur. L'ancien pointeur global n'est plus utilisé.

CODEX_HOME, ChatGPT, clés API, fournisseur/modèle/fuseau par défaut, découverte et
activation des skills, installations et sessions vocales sont propres au compte.
Les nouveaux profils disposent d'une identité Unix et d'un home privé distincts,
sans copier les accès du profil initial. Worker et sauvegarde choisissent toujours
le propriétaire ; le suivi de reconnexion MCP est indépendant pour chaque compte.
Les ressources CPU/mémoire/concurrence et le binaire Codex restent communs.

Prompts, nom affiché, taille des textes, animations et conversations masquées sont
persistés côté serveur Nora par compte (API v1, révision du document et CAS par
prompt). Import des anciennes données locales sans écrasement des valeurs déjà
serveur, tombstones pour ne pas ressusciter un prompt supprimé, reçus idempotents,
modifications incertaines récupérables dans Réglages. Cache/drafts d'onglet séparés.
Ce stockage serveur ne réplique pas les clés ni les préférences entre plusieurs
installations Nora. Les fichiers AGENTS.md/SKILL.md restent des fichiers standards.
Spec : docs/specs/SEPARATION-COMPLETE-PROFILS.md ; revue :
docs/reviews/2026-12-01-separation-profils.md.

### 3 décembre — onboarding et identité par profil

L’univers Onde reste inchangé. Le bloc d’en-tête porte la progression Compte → Fournisseur → Modèle → Identité, avec une action fixe dans un footer séparé. Les quatre portraits sont des visuels existants ; le nom choisi apparaît dans le header et la conversation. Les réglages réutilisent exactement le même sélecteur. Aucun remplacement des textes utilisateur.

Captures du véritable HTML : [fournisseurs mobile](../../../output/playwright/onboarding-identity/provider-320.png), [identité mobile](../../../output/playwright/onboarding-identity/identity-320.png), [conversation mobile](../../../output/playwright/onboarding-identity/conversation-320.png), [réglages desktop](../../../output/playwright/onboarding-identity/settings-1440.png). Les données des captures sont synthétiques, distinctes du compte réel. [Spec](../../../docs/specs/ONBOARDING-IDENTITE.md), [auto-revue](../../../docs/reviews/ONBOARDING-IDENTITE.md).

### Proposition d’avatars adultes — 3 décembre
[Quatre présences Nora et nouveau set de douze identités](../../avatars-editorial-v1/README.md), dessin cartoon plus adulte, transparence réelle et fonds Onde en CSS. Proposition non activée dans le produit. [Audit des personnalités et standards](../../../docs/reviews/IDENTITES-ET-STANDARDS-AGENTS.md).

## Portraits actifs
Voir ../../avatars-humanoides-v2/README.md et apps/web/assets/portraits : quatre portraits Prisme/Sillage, variantes féminines/masculines et équipe humanoïde. Les fiches en overlay sont qualifiées sur le HTML réel à 320/390/768/1440.

## Intégration de la direction v7
Les atlas actifs equipe-validee et nora-six sont dans apps/web/assets/portraits ; sources PNG conservées, WebP seuls diffusés. Parité humains/bots de la planche et Lin retenue. Audit commun du menu, des40vues et des parcours : docs/reviews/AUDIT-GLOBAL-ET-AVATARS.md.
