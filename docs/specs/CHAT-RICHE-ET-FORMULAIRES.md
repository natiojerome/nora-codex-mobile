# Chat riche et formulaires — 8 décembre 2026

## État et référence

Le chat échappe chaque réponse en texte brut. Référence consultée en lecture seule :
ancienne Nora, ChatView/ResponsiveTable/InteractionPrompt. Reprendre ses comportements
sans importer React : Markdown GFM, tableaux agrandissables/cartes, blocs de code
copiables et demandes de choix/formulaires nora-ui. Conserver Onde et ses avatars.

## Plan

1. Parser Markdown avec Marked et filtrer le HTML avec DOMPurify, versions épinglées
   dans le workspace web et lockfile. Distribuer localement les ESM et licences ;
   supprimer leurs références aux source maps non publiées. Aucun CDN runtime.
2. Même rendu pour réponses, streaming et historique assistant importé. Messages
   utilisateur restent en texte. Copie du message garde le texte original.
3. Tableaux : défilement contenu, agrandissement dans le dialog existant, modes
   Tableau/Cartes. Code : copie locale. Liens validés, images même origine/raster
   data affichées ; images externes ouvertes par lien selon la CSP existante.
   Les chemins locaux non servis restent du texte, sans faux explorateur de fichiers.
4. Formulaires compatibles avec le bloc fenced nora-ui de l’ancienne Nora :
   requestId, title, description?, submitLabel?, questions[1..5]. Questions single,
   multiple ou text ; identifiants uniques, options2..8, bornes explicites et
   champs requis. JSON invalide reste du code. Pas de HTML de formulaire arbitraire.
5. Réponse au formulaire = nouveau message utilisateur dans le même fil, transmis
   par le circuit d’envoi existant (reçu/idempotence/réconciliation). Marqueur de
   réponse lié à la mission source et requestId. Pas d’exécution depuis le rendu.
   Brouillon du composeur et pièces jointes conservés séparément. Pas de double
   soumission ; un ancien formulaire après reprise de la discussion devient inactif.
6. Ajouter les consignes de présentation au worker interactif : Markdown et exemple
   nora-ui, attente de réponse avant toute action dépendante. Aucun outil historique
   ni demande Codex bloquante réintroduits ; aucun nouveau port ou schéma SQL.

## Contrat nora-ui, version1

Compatibilité avec le bloc legacy, sans migration. Identifiants1..80caractères
ASCII alphanumériques, tiret ou underscore (premier caractère alphanumérique).
Titre120caractères, description500 ; libellé de question180, description300 ;
libellé d’option100, description220. Les réponses sont des tableaux de chaînes
par identifiant de question. Un identifiant ne modifie jamais un prototype JS.

## États et limites

La demande n’est interactive qu’après succès de sa mission et seulement dans le
fil courant. Les historiques importés et les sorties partielles restent consultables
sans action. Validation accessible et erreurs dans le formulaire ; valeurs préservées
pendant polling. Une réponse incertaine emprunte la vérification d’envoi existante,
jamais un rejeu automatique. Aucune valeur par défaut ne vaut réponse utilisateur.

L’HTML modèle n’accède ni aux attributs data-action, ni aux scripts, iframes, SVG,
styles ou formulaires actifs. Les blocs nora-ui sont validés avant construction de
contrôles de confiance. La sélection ne change pas les permissions d’exécution.
Ne pas annoncer fichiers locaux/visuels externes comme servis par un backend absent.

## Réception

Markdown/titres/listes/tableaux/liens/code et HTML hostile ; tableau mobile sans
débordement, modes et fermeture clavier ; formulaires simples/multiples/texte,
min/max, erreur, aucun choix prévalidé, polling, envoi dans le même fil, annulation,
doublon/rechargement/issue incertaine, brouillon et pièces jointes préservés.
320/390/768/1440 avec noms longs et réponse remplie. Tests types/format/build/backend,
suites navigateur pertinentes, auto-revue et smoke HTTPS sans LLM. Déploiement
worker idle et frontend atomiques, versions précédentes conservées ; aucune donnée
historique ou credential de l’ancienne Nora migré.
