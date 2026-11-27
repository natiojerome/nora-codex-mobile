# Nora / Relais

Traverse est jugé moyen ; Signal reste conservé. Relais propose un fil comme
accueil et des panneaux de travail contextuels, sans navigation basse ni dashboard.
Contrat écrit avant code : docs/specs/RELAIS-EXPLORATION.md (8148b9a).

## Architecture visible
La conversation reste le centre logique ; retour nommé au même fil depuis les
panneaux, fermeture visible et raccourci Échap. Menu compact de douze entrées
réparties en trois groupes, toutes visibles à 320 px, sans onglets de menu.
Modèle, Prompts, équipe/style et options dans le composeur ; le micro principal
et la saisie manuelle restent accessibles. Dossiers en répertoire, agents en
fiches de mission, skills en recettes et personnalités avec réglages de ton.
Sur desktop, le fil reste représenté à gauche et le panneau se déploie à droite.
Sur téléphone, panneau presque plein écran sous la marque et le retour au fil.

## Modules et limites
app.js gère le cadre conversation/panneau, studio.js les comportements agents,
skills/personnalités/projets/automatisations et le menu ; access.js les connexions
de démo ; hub.css porte la composition et Sora (OFL incluse).
Contrôles locaux hérités de Prisme, namespace nora-relais-* indépendant.
Conversations et défaut des nouveaux fils, rôles et icônes restent distincts.

Ce prototype n’utilise aucun backend, LLM, OAuth ou micro réel. Les modèles,
quotas, données, tâches et connexions sont fictifs. Cartouche Prototype ; ne saisir
que les identifiants de démo. Les valeurs sensibles sont vidées avant traitement,
et ni elles ni les adresses saisies ne sont enregistrées. SKILL.md et fichiers
restent des copies locales. L’application raccordée et les quatre pistes
précédentes restent hors périmètre. Pas de transposition finale revendiquée.

## Preuves et publication
Sur nora-dev : `PLAYWRIGHT_BROWSERS_PATH=/var/cache/neo-playwright node design/explorations/relais/qualify.mjs`.
28 vues sur quatre formats (320×568 à desktop), parcours hérités, nouveau retour
au fil, menu complet, configuration depuis le composeur, alignement des agents.
Zéro /ui attendu ; formulaires et erreurs/reprises qualifiés avec données fictives.
Rapport et captures : qualification/ui/relais. Planches ensemble, details,
pilotage, connexions, acces et erreurs. Sources de planches HTML locales uniquement.
Root : `python3 design/explorations/relais/deploy.py` ; ajout /lab/relais/ seulement,
comparaison byte pour byte des autres fichiers ; aucun changement Caddy/service.
Contrôle HTTPS : `node design/explorations/relais/live.mjs --prototype`.
