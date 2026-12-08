# Revue du module d’affichage — copie ciblée

Auto-revue, pas de revue indépendante. Contrat : docs/specs/CHAT-COPIE-ET-REVUE.md.

## Livré dans ce lot

- Blocs commande/code/texte : bouton existant conservé, copie sans la newline
  ajoutée par le renderer. Indentation, accents, caractères spéciaux et paragraphes
  internes conservés. Blocs text en police de lecture avec retour à la ligne ;
  code14px pour éviter une réduction typographique héritée.
- Code en ligne et citations : nouvelles copies ciblées ; les citations copient
  le texte/paragraphes visibles sans Markdown ni contrôles. Pas de bouton ajouté
  dans un lien autour d’un code inline pour éviter les interactions imbriquées.
- Tableaux : copie en colonnes tabulées, en-têtes compris, depuis le message ou
  le dialog agrandi. Retours/tabulations internes des cellules normalisés en espaces.
- Helper commun aux blocs, messages complets et copies des historiques importés.
  Retour Copié/icone puis restauration, y compris clics répétés. Refus/absence de
  Clipboard : dialog readonly avec sélection manuelle, sans execCommand ni faux succès.
- Consignes worker : commandes en blocs de leur langage, sans invite artificielle ;
  modèles/messages prêts à copier en text, explications séparées. Aucun bouton Exécuter.

## Vérifications et constats corrigés

Types628frontières, format/build,116backend réussis et1suite optionnelle ignorée,
4gardes produit ; suites chat-copy (inclut rich-chat), conversations et
conversation-import réussies. Contenus exacts de commandes multilignes et textes,
inline, citations et TSV ; retour visuel, refus Clipboard, textarea readonly
sélectionnée, zéro POST durant les copies, HTML hostile et formulaires/réception
incertaine toujours vérifiés. Captures320/390/768/1440 relues.

Le feedback de copie a été centralisé : ancien chemin générique échouait sans
copie manuelle. Les attributs initiaux sont restaurés même s’ils étaient absents,
et un échec retire un éventuel précédent feedback Copié. Les icônes de copie
ne s’incluent jamais dans une citation ou un tableau copiés. Le rendu HTML reste
assaini avant ajout des seuls contrôles locaux ; aucun droit supplémentaire.

## Fonctions d’affichage restant absentes ou limitées

- Pas de visionneuse d’image avec zoom/téléchargement/repli ; les images externes
  restent des liens pour respecter la CSP actuelle.
- Pas d’ouverture des chemins locaux/PDF via un explorateur ou un port de fichiers
  autorisé. Aucun lien mort n’est présenté comme un explorateur raccordé.
- La lecture vocale utilise encore le résultat brut (Markdown/JSON), sans projection
  spécifique du rendu riche pour la synthèse.
- Code sans coloration syntaxique ; pas de rendu mathématique ou Mermaid dédié.
  Ce sont des extensions possibles, pas des fonctions annoncées comme livrées.
- Formulaires nora-ui qualifiés avec données synthétiques ; génération par modèle
  réel et questions natives bloquantes Codex restent des qualifications distinctes.

Publication frontend/worker idle réversible, releases précédentes conservées et
horloge rétablie. Smoke HTTPS avec données interceptées côté navigateur et contrôle
séparé d’assets/CDP ; zéro écriture métier ou appel LLM pendant la qualification.
Cinq services requis actifs, horloge rétablie ;74JS/72modules Chrome sans référence
de map morte. Preuves : output/playwright/chat-copy et chat-copy-live. Aucun contrat API/SQL,
modèle de permission ou profil de sandbox modifié.
