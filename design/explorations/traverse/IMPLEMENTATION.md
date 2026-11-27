# Traverse — prototype navigable

Les deux images initiales restent conservées. L’implémentation ajoute une démo
isolée sous /lab/traverse/ ; aucune migration de l’application Nora raccordée.
Contrat avant code : docs/specs/TRAVERSE-NAVIGABLE.md, commit 582d0b0.

## Composition et responsabilités
- journal.js : boîte de décisions locale, aperçu en overlay, validation et reprise.
- app.js : navigation haute Journal/Dossiers/Équipe, transcript sans bulles,
  composeur commun ; hors conversation, le fil destinataire est nommé.
- studio.js : roster et fiche dans une même vue, modèle/skills/personnalité,
  dossier à onglets et objectifs reliés. Délégation dans un footer visible.
- access.js : étapes verticales et choix terminés condensés, formulaires de
  démonstration, attente/refus/reprise. Ni compte ni fournisseur réel contacté.
- chassis.css : nouvelle composition Traverse et Barlow sous OFL. Les contrôles
  déjà qualifiés de Prisme restent la base, dans un namespace indépendant.

Sources de la démo : site/. Tests : qualify.mjs et live.mjs. Les captures de
l’implémentation sont dans qualification/ui/traverse, distinctes des deux images
générées usage.png et connexions.png. Ces images restent des concepts historiques,
avec leurs artefacts documentés. La démo ne revendique pas une identité pixel à pixel.

## Interactions de démonstration
Renommer, écrire dans des fils distincts, choisir modèle du fil ou défaut, filtres,
agents/skills/personnalités/prompts, routines sans LLM, événements et file,
workspace local, compte puis fournisseur/modèle/personnalité, centre MCP.
Les actions modifient uniquement les données locales du prototype. Le microphone
illustre l’état d’écoute sans capter de son ni contacter un fournisseur vocal.
N’utiliser aucun vrai identifiant : champs fictifs effacés à la soumission.

## Qualification et publication
Sur nora-dev : `PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/traverse/qualify.mjs`.
28 vues de 320×568 à desktop, parcours conservés de Prisme et tests Traverse :
journal, validation locale/reload, sélection d’agent dans le roster, composeur
commun et retour au fil. Aucun appel /ui, OAuth, MCP ou LLM attendu.
Root : `python3 design/explorations/traverse/deploy.py` ; ajout lab/traverse
seulement. Chaque autre fichier publié est comparé byte pour byte. Aucun service,
credential ou donnée de l’application modifié. Contrôle HTTPS : live.mjs --prototype.
