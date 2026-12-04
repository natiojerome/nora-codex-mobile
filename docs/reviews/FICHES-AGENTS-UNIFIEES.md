# Fiches agents unifiées — auto-revue du 4 décembre

La demande porte sur la cohérence de gestion : Nora est l’agent principal, visible dans Agents et géré comme un profil. Le catalogue des spécialistes et les ressources de coordination restent distincts au stockage, mais ne demandent plus à l’utilisateur de chercher les mêmes réglages dans plusieurs pages. Le socle Onde et les avatars validés sont conservés.

## Contrôles de code

- Composant partagé pour carte, portrait, nom, rôle et sections. Les portraits inutilisés ne sont pas de faux agents. La fiche s’ouvre avant les formulaires.
- Le principal conserve les reçus de préférences, la révision de personnalité et les routes moteur/exécution existantes. Chaque sauvegarde a son propre résultat ; aucune transaction multi-services fictive.
- Principal protégé, identité configurable ; conversation distincte du défaut global. Réglages garde le compte humain, l’affichage et l’administration. Connexions fournisseurs ne contient plus une seconde configuration du modèle par défaut.
- Sauvegarde des modes gardée aussi au niveau du contrôleur par compte et génération de reset, en complément du client HTTP déjà protégé. Une réponse arrivée après fermeture peut actualiser le résumé du même compte, sans réinjecter un autre profil. Test avec réponse PATCH suspendue et changement d’identité locale.
- Lectures de sous-éditeur gardées par compte, route et instance. Loader immédiat, boutons désactivés pendant lecture et fermeture/reprise explicites. Une personnalité arrivée après annulation ne rouvre pas son formulaire. Retour navigateur ferme la fiche.
- Les limites des spécialistes passent par le schéma HTTP fermé, la résolution du catalogue, le plan figé, le fil enfant, la mission et l’événement. Minimum des permissions parent/profil ; un YOLO de profil ne constitue pas une élévation. Les anciens plans héritent.
- Les reçus/CAS, conflits avec relecture, suppression/restauration et isolation de profil sont conservés. Une ancienne release ignorant les limites enregistrées est bloquée au rollback. Aucun nouveau droit MCP.
- Le test PostgreSQL a d’abord échoué car son parent YOLO verrouillait normalement toute la file. Le scénario concurrent utilise désormais un parent écriture projet ; la matrice des neuf combinaisons vérifie séparément les politiques YOLO. Aucune règle de file n’a été relâchée.

Ceci est une auto-revue, pas une revue indépendante. Les tests navigateur automatisés utilisent des données synthétiques ; aucune génération LLM et aucun réglage utilisateur ne sont nécessaires. Les preuves finales et les limites sont consignées dans docs/QUALIFICATION.md et output/playwright/unified-agents.
