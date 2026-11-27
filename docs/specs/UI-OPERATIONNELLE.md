# UI opérationnelle — spécification de livraison

Statut : implémentée et testée ; revue dans ../reviews/REVUE-NETTOYAGE-UI.md.
Spécifiée avant implémentation (commit85a14e5). Demande de Jérôme du 27 novembre 2026 :
retirer ce qui ne fonctionne pas ou n’est pas raccordé, réparer les visuels,
planifier avant de coder et relire le code après implémentation.

## Périmètre

Conserver le style Station claire, le logo et le drone. Ce lot ne raccorde aucun
nouveau service, micro, agent, skill, notification ou automatisation. Ne supprimer
ni compte, clé, mission, conversation, projet MCP, Prompt ou fichier utilisateur.
Les sources de design historiques restent versionnées, hors application déployée.

Une configuration de fournisseur ou d’accès MCP reste une fonction réelle :
l’interface effectue une authentification et enregistre un accès vérifié.
Une fonction locale réellement utilisable (Prompts, brouillon, export, archive)
reste présente et indique sa portée locale.

## Exigences vérifiables

| ID | Exigence | Critère de réception |
|---|---|---|
| UI-01 | Routes produit explicites | Un manifeste unique recense uniquement les écrans utilisables ; aucune maquette n’est rendue en secours. |
| UI-02 | Retrait des aperçus publics | Aucun catalogue, mode design, faux projet ou données d’exemple dans le bundle produit ; anciennes routes non disponibles renvoient au QG. |
| UI-03 | Navigation réelle | Menu mobile, latéral et conversation : chaque destination appartient au manifeste et possède un rendu réel. Agents, Skills, voix, workflows, routines, mémoire, administration et fichiers serveur absents. |
| UI-04 | Composeur utilisable | Texte, fichier texte, Prompts, réglages et modèle configuré seulement. Aucun micro, photo ou bouton sans effet. Un envoi reste idempotent après coupure. |
| UI-05 | Informations honnêtes | Aucun compteur contexte/quota/reset/tokens vide, faux projet de contexte ou option de notification sans livraison. Métadonnées de réponse seulement si disponibles ; durée totale identifiée comme telle. |
| UI-06 | Titres compréhensibles | Les nouveaux fils utilisent le texte saisi ou le nom choisi localement ; les anciens sans titre utilisent une date. Jamais le préfixe technique des Prompts. |
| UI-07 | Images et icônes | Logo/drone chargés, contenus non déformés ; noms d’icônes déclarés, pas de remplacement silencieux par une icône de document. |
| UI-08 | Mobile compact | À 320×568 et 360×648 : aucun débordement, header auteur/date/actions lisibles, footer de réponse stable, composeur entièrement visible ; défilement central utilisable. |
| UI-09 | États réels | Vide, chargement, erreur, déconnexion et création d’issue inconnue restent compréhensibles. Les changements de projet remettent le défilement au bon endroit. |
| UI-10 | Données et sécurité | Origine, cookie propriétaire, effacement des mots de passe, stockage privé, versions et reçus inchangés et testés. |
| UI-11 | Revue finale | Relecture du diff, des routes/actions et des styles ; résultats consignés avec défauts corrigés et limites restantes. |

## Parcours conservés

Compte MCP et fournisseur ; QG ; recherche dans les demandes chargées ;
conversations locales, nouveau fil, copie/relance/arrêt/archives locales ;
activité, demande et journal ; Projets MCP et leurs éléments ;
Connexions et autorisation/lecture Conversations ; fournisseurs/modèles ;
Prompts locaux ; pièces jointes texte ; préférences d’affichage ; session ;
diagnostic réel et export des demandes chargées.

Les vues faisant double emploi sont retirées de la navigation. Les anciennes
adresses équivalentes peuvent être redirigées vers la vue réelle correspondante.
Le mode maquette historique n’est plus un mode du produit, même par URL directe.

## Vérification

Tests de parcours sur fixtures isolées, sans appel LLM ni écriture métier réelle.
Contrôle de toutes les routes/actions visibles, images, SVG et géométrie avec
contenus longs et une vraie réponse synthétique affichée, et pas seulement
des écrans vides. Vérifications à 320×568, 360×648, tablette et ordinateur.
Test HTTPS de la release : empreintes servies, CSP, ressources, refus des API
privées sans compte. Préserver les sessions réelles ; ne pas fabriquer de cookie
propriétaire pour la qualification.
