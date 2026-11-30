# Implémentation Onde — référence validée le 28 novembre 2026

## État observé
34 routes produit TypeScript/DOM, comptes MCP et onboarding fournisseur raccordés,
conversations persistantes et modèle par fil, projets/MCP, prompts locaux,
fichiers texte et dictée existants. Thème Aurore rejeté, remplacé par Onde validé.
Les vues du lab utilisent des données de composition qui ne doivent pas entrer dans le produit.

## Lot livré
1. Remplacer le skin actif par les tokens et composants Onde : police Space locale,
   brume #f2f7f6, lagon #087f79, encre #173b40, abricot #f3b590, sage #dcece6.
2. Un bloc fixe identité Nora / titre 18px / sous-titre 11px / menu à droite,
   outils de recherche et filtres à l’intérieur ; conserver les paramètres des routes.
3. Composer unique partagé : textarea pleine largeur seul, 48–160px autogrow,
   ligne séparée modèle / prompts rapides / joindre / voix / envoi. Les fichiers
   et états vocaux restent visibles sans recouvrir le texte.
4. Overlay Prompts rapides : uniquement les prompts à insérer et autorisés au fil,
   recherche, insertion additive, aucun envoi automatique, pas de requête inutile
   ni de perte du brouillon ou de l’identifiant. État vide avec accès à la bibliothèque.
   Même comportement pour le composeur global, sans créer un fil avant l’envoi.
5. Habiller toutes les routes réellement supportées : compte/fournisseur,
   accueil, projets, conversations, personnages, prompts, modèles, MCP et réglages.
   Pièces jointes dans un overlay. Indicateurs contexte/quotas uniquement si mesurés :
   le backend ne les fournit pas aujourd’hui, ne pas copier les nombres du lab.
6. Maintenir les actions et services existants. Ne pas ajouter de faux runs,
   tâches/flows, mémoire ou skills sans adaptateur métier ; lots ultérieurs explicites.

## Réception
- Comparaison des captures produit avec les mêmes composants Onde ; avatars alpha conservés.
- Contrôle 320/360/390px, tablette, desktop et faible hauteur ; seul le contenu défile.
- Header/menu, noms longs et messages remplis sans débordement horizontal.
- Textarea seul sur sa ligne, hauteur bornée, copie, relance et métadonnées compactes.
- Prompts sans envoi, autogrow après saisie/insertion/dictée/rendu, brouillon persistant.
- Identité de conversation, défaut fournisseur et modèle du fil inchangés.
- Vérifications de compte/onboarding et projets/MCP existantes, erreurs dans les overlays.
- Tests et auto-revue avant déploiement atomique, rollback conservé, aucun changement
  de base ou de service. Le lab Onde reste disponible pour comparer.

## Lots suivants
Agents exécutables et délégation ; skills et personnalités portables ; automatisations
sans/avec LLM et flows événementiels ; mémoire et fichiers reliés aux données réelles ;
quotas et contexte exposés par le moteur. Chaque lot exige son contrat et ses tests.

## 30 novembre — permissions et navigation
Conserver le thème et les avatars. Évolution opérationnelle :
[YOLO et navigation](YOLO-ET-NAVIGATION.md), retour dans le bloc d’en-tête,
contrôles d’exécution globaux/par fil en overlay, listes et formulaires espacés
par leurs conteneurs. Accès assistant compact dans les réglages et bibliothèques.
Captures du produit : qualification/ui/execution-navigation.
