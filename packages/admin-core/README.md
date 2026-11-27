# @nora/admin-core

Primitives communes aux deux MCP locaux : erreurs structurées, commandes bornées
sans shell, transport d’observation Unix et aperçus non exécutables.

Ce package ne contient ni logique UFW, ni logique Caddy, ni moteur Nora ou LLM.
Les adaptateurs propriétaires définissent les seuls exécutables et arguments
utilisables. Ne jamais fournir `command()` comme outil MCP de commande arbitraire.

Les sockets exposent exclusivement `GET /v1/snapshot`. Leur répertoire doit
appartenir à l’observateur et ne pas être modifiable par d’autres comptes/groupes.
Le socket est en 0660, dans un dossier à accès restreint. L’autorisation actuelle
est celle des permissions OS ; aucune identité MCP déclarative n’accorde de droits.
