# Onboarding — implémentation Station claire

Captures réelles du frontend compilé, avec données de qualification synthétiques :
aucun mot de passe, device_code ou accès MCP n’apparaît dans ces images.

- [Accueil 320×568](welcome-320.png) · [360×648](welcome-360.png)
- [Autorisation 320×568](authorize-320.png) · [360×648](authorize-360.png)
- [Refus 320×568](refused-320.png) · [360×648](refused-360.png)
- [Compte connecté 320×568](connected-320.png) · [360×648](connected-360.png)

Enchaînement : lien privé initial → création/connexion → portail MCP dans un
autre onglet → autorisation → reprise automatique → confirmation → QG.
Le consentement reste sur le portail ; les formulaires email/mot de passe ne
sont pas dupliqués dans Nora. Reconnexion : même compte, sans recréer les clés.

Le logo à orbite et le drone communs sont conservés. Trois repères compacts
indiquent compte, autorisation et confirmation. Les écrans longs défilent sur
petit téléphone. Aucun changement du thème clair ni du vocabulaire Prompts.

Les sources S001/S002 du renderer et le catalogue web reflètent ce parcours.
Les anciens PDF et PNG globaux sont la série de validation visuelle antérieure ;
ce dossier fait référence pour le parcours de compte réellement implémenté.
Voir [contrat et limites](../../../../docs/ONBOARDING.md).
