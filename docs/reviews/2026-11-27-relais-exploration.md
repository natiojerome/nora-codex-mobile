# Auto-revue — Relais

Revue de l’agent implémenteur. Aucune revue indépendante revendiquée.

Spécification avant code, sous /lab/relais/ seulement. Le changement porte sur le
point d’entrée, les panneaux, le retour au même fil, le menu complet et la place
des réglages dans le composeur. Les anciennes pistes restent préservées.

Les panneaux réutilisent les états et formulaires qualifiés. Un seul panneau de
travail à la fois, données conservées et titre du fil visible dans son retour ;
Échap le ferme quand aucun dialog de formulaire n’est ouvert. Les formulaires
restent des dialogs accessibles au-dessus des panneaux, sans ajout en bas de page.

Le menu expose douze entrées sans onglets ; piège de focus natif et zéro scroll
vérifiés à 320 px. La configuration du fil est accessible dans le composeur,
avec agent/skills/personnalité distincts. Modèles du fil et défaut restent séparés.
Les vues de compte/fournisseur et le centre MCP restent des simulations explicites.

Revue des captures conversation, dossiers, menu et agents à 320 px. Une règle
héritée empilait le header des fiches agent ; correction en rangée, test de
l’alignement de l’avatar et du nom. Licence Sora incluse et ancienne police non
utilisée retirée. Cartouche Prototype sur chaque vue ; aucun appel de service.

Check, format:check, build et 25 tests unitaires réussis (un wrapper PG facultatif
ignoré ; pas de changement backend). Validation sur téléphone physique et choix
esthétique de Jérôme restent à recueillir. Aucun nouveau design final approuvé.

Qualification dédiée réussie : titres et géométrie de 28 vues sur quatre formats,
parcours métier conservés, panneau et retour au même fil, menu complet sans scroll,
configuration depuis le composeur, alignement d’avatar/nom testé. Aucun /ui ni erreur
navigateur ; les données sensibles fictives ne sont pas persistées. Captures finales
relues, dont la rangée des fiches d’agents après correction de spécificité CSS.

Publication et qualification HTTPS réussies : assets conformes, menu complet,
renommage, agents/skills/personnalités, connexion/reprise, panneau et retour au fil
vérifiés, zéro API et aucune erreur navigateur. Produit et quatre autres pistes
préservés byte pour byte. Preuves : qualification/ui/relais/live.json et
deployment.json. Aucun service ni donnée de production modifié.
