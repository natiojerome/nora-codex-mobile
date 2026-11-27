# Nora / Prisme — troisième piste et parcours de connexion

Jérôme apprécie beaucoup Signal et demande de le conserver. Proposer une autre
direction incluant les écrans de connexion, en gardant agents, skills, personnalités
et la couverture du harness. Signal et Orbite restent intacts. Le guide frontend-design
reste la méthode : plan, critique, code, revue des captures.

## Direction avant code

DM Sans, papier #f7f6fa, encre prune #373044, framboise #cb405d, bleu ciel #e9f2fb,
vanille #f5eac4. Formulaires soulignés et labels courts, agent par ligne plutôt que
cartes 2×2, skills en fiches de recette, personnalités en choix empilés. Conversation
avec réponse Nora sur papier bleu et saisie framboise ; navigation compacte sur socle.
Le menu conserve trois rubriques pour ne pas perdre les fonctions de Signal.
Critique : éviter un simple recoloriage, les dégradés violets et le retour aux gros CTA
de création. Garder les voix, acteurs et scopes compréhensibles, icônes constantes.

## Parcours ajoutés

Accueil / connexion / création du compte Nora-MCP dans Nora ; choix du fournisseur ;
autorisation ChatGPT et attente/expiration ; clé API et refus ; modèle de démarrage ;
personnalité ; installation prête. Le compte seul ne termine pas l’onboarding.
Centre de connexions : compte / fournisseurs / MCP, statuts, autorisation, erreur,
reprise ; ajout d’un MCP HTTPS avec OAuth ou nom de variable d’environnement.

## Contrat strict du prototype

Cartouche Prototype permanent ; aucune requête de compte, OAuth, MCP, LLM ou voix.
Les champs sont clairement de démonstration. Ne jamais y saisir de vrais identifiants.
Aucun mot de passe, e-mail saisi ou clé n’est loggé ou enregistré. Vider les valeurs
sensibles à la soumission ; ne persister que des choix et états simulés. Code OAuth
fictif. Les timers servent uniquement à illustrer attente/succès, pas une vraie connexion.
Publication /lab/prisme/ avec préservation byte pour byte du produit, Orbite et Signal.

## Réception

Conserver les tests de Signal (agents/skills/personnalités/scopes/automatisations).
Tester connexion puis configuration complète, création de compte, erreur et reprise,
API refusée puis acceptée en simulation, OAuth expiré puis reprise, ajout MCP,
absence de secrets dans localStorage et de toute requête /ui. Captures de 320×568
à desktop, planches dédiées aux connexions et erreurs. Aucune validation esthétique
finale ou connexion réelle revendiquée.
