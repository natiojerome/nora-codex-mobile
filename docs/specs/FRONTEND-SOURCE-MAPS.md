# Références de source maps du frontend — 8 décembre 2026

État : le frontend hérite sourceMap=true du socle TypeScript. Le déploiement
statique exclut *.map ; les JS publiés gardent sourceMappingURL. DevTools demande
main.js.map et primary-agent.js.map, tous deux404. Cela ne bloque pas l’exécution
mais pollue la console et n’offre pas de débogage TypeScript fonctionnel.

Périmètre : surcharger sourceMap=false dans apps/web/tsconfig.json, puis reconstruire
et publier le frontend. Le nettoyage de dist existant retire les anciennes maps.
Conserver le socle backend et la politique de publication existants. Pas de
changement d’authentification, de parcours, d’API ou d’installateur.

Réception : types/format/build/backend ; inspection de tous les JS du build sans
sourceMappingURL ni fichiers *.map ; garde produit existante. Publication statique
réversible et inspection Chrome/CDP des modules réellement reçus en HTTPS, notamment
main.js et primary-agent.js : aucune sourceMapURL. Ne pas prétendre restaurer le
débogage TypeScript ; DevTools continue à déboguer les JS publiés. Un ancien onglet
peut nécessiter un rechargement pour abandonner le JS déjà reçu.
