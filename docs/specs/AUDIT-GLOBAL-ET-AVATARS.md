# Avatars validés et audit global — 3 décembre 2026

## Périmètre
Intégrer la proposition v7 sans changer les responsabilités des agents : six humains/six bots sur la planche et Lin humaine au carré noir. Six choix Nora dont Prisme féminin, sans entités. Préserver les valeurs historiques de préférences et ajouter deux identifiants fermés pour drone/visière ; préférences serveur et imports valident ces valeurs, sans URL arbitraire. Les autres données des comptes restent intactes.

Sources approuvées archivées ; détourage par image_gen, atlas PNG transparents et WebP optimisés, cadrage CSS des cellules sans texte dessiné. Prisme féminin original conservé. Noms et portraits restent indépendants des permissions et des rôles. Une planche est une source artistique, pas une preuve de l’exécution des agents.

## Défauts et critères
L’en-tête doit réserver la largeur réelle de chaque bouton, aligner notifications et menu dans leur bloc, préserver icône carrée et cible40px, rayon8px, et ne pas réserver de colonne au menu masqué sur desktop. Aucun chevauchement ni débordement à320/390/768/1440, texte normal et grand.

Audit exhaustif des40vues du manifeste, destinations internes, accès direct/reload, menus/fermeture/Escape/retour, contexte conversation/projet et overlays. Distinguer vues remplies qualifiées par les suites métier des vues sans sélection/service indisponible : ne pas annoncer un parcours couvert à partir du seul chargement d’une page. Les liens ne doivent pas fabriquer une nouvelle conversation pour revenir d’un écran sans sélection.

Parcours métier à couvrir : compte/onboarding/reprise/profil ; conversations/création/projet/modèle/prompts/pièces jointes/sauvegarde/import/suppression ; projets/objectifs/blocages/workspaces ; fournisseurs/modèles/filtres ; agents/skills/personnalités/mémoire ; MCP/permissions ; tâches/règles/webhooks ; notifications/reprise ; activité/journal. Les vrais appels payants et réception OS des notifications restent hors qualification.

## Livraison
Contrats validés, tests serveur et PG temporaire, nouvelles assertions de géométrie/navigation et régression UI complète. Auto-revue documentée et captures remplies, sauvegarde privée, déploiement API/gateway/worker/statique compatible, HTTPS lecture seule, sessions QA révoquées et GitHub. Aucun compte réel modifié pour un test. Simplifications appliquées uniquement lorsqu’elles corrigent un détour clairement observé ; autres idées documentées séparément.
