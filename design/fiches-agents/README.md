# Fiches agents — interface réelle

Le thème Onde et les portraits validés sont conservés. Une carte = un agent réel : principal en premier, puis spécialistes ; les autres portraits restent au sélecteur. Grille responsive 2/3/4 colonnes, cartes à bordure fine et coins 8px, avatar72px.

L’overlay présente d’abord un profil : portrait80px, nom, rôle, badge et résumé, puis sections séparées. Modifier ouvre les formulaires. Spécialistes : Profil, Style, Skills, Exécution ; guides sous Instructions avancées. Principal : identité, personnalité, accès aux capacités, modèle et mode par défaut. Les paramètres du compte humain restent aux Réglages.

Les en-têtes/actions de l’overlay restent visibles ; le corps défile. Les retours des sous-éditeurs reviennent au profil ; la navigation navigateur ne rouvre aucun ancien panneau. Aucun nouvel effet d’image ni composant non implémenté n’est promis.

Sources : apps/web/src/agent-profile-view.ts, primary-agent.ts, team-editor.ts et apps/web/controls.css.
Captures de l’interface réelle et rapports : output/playwright/unified-agents. Données de qualification synthétiques ; noms longs testés aux largeurs320,390,768,1440.
