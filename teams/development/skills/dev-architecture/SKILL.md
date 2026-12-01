---
name: dev-architecture
description: "Cadrer une modification technique et ses contrats avant implémentation ; utile pour changements transversaux, migrations et choix de frontières."
---

# Architecture exécutable

Pars du comportement demandé et des points d'entrée réellement utilisés. Lis les contrats, adaptateurs et contraintes de déploiement concernés ; une documentation ancienne n'est pas une preuve d'exécution.

Propose la plus petite frontière qui porte le changement. Les identifiants métier et instructions portables restent indépendants du harness. Explique les alternatives lorsqu'elles changent coût, exploitation, sûreté ou réversibilité.

Pour une mutation durable ou externe, précise identité, autorité, transaction, reçu d'idempotence, issue inconnue et reprise. Une réponse perdue ne prouve pas l'échec. Ne présente pas deux écritures indépendantes comme une opération atomique.

Livre un plan avec contrats/fichiers à modifier, cas de réception observables et migration/retour arrière si nécessaires. Si une petite correction suffit, garde ce périmètre.
