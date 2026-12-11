---
name: backend-integration
description: "Raccorder un fournisseur ou harness derrière un port, avec traduction des identifiants et réconciliation des effets externes."
---

# Intégrer un système externe

Entrées : résultat métier, port attendu, contrat actuel du fournisseur et moyens d’accès déjà autorisés.

1. Vérifier la capacité et ses dépendances réelles. Un outil annoncé ou une connexion enregistrée ne prouve pas une intégration configurée ; ne pas inventer un endpoint absent.
2. Isoler transport/SDK et formats externes dans l’adaptateur. Traduire les IDs moteur/fournisseur aux frontières ; garder les IDs métier et instructions indépendants du harness.
3. Fixer délais, pagination, erreurs et traitement des secrets. Les valeurs d’accès viennent du parcours privé ; les logs/réponses publics restent expurgés.
4. Pour une mutation externe, persister tentative et reçu selon le contrat. Une coupure après envoi devient inconnue, pas un échec rejouable ; définir lecture de réconciliation et reprise bornée.
5. Tester le port avec une fixture qui reproduit succès, refus et réponse perdue. Identifier ce qui exige un fournisseur réel ; une simulation ne prouve ni permission ni connectivité réelles.

Livrer adaptateur, contrats, traitement des états et preuves. Ne pas ajouter un appel payant, e-mail ou provisionnement réel pour valider l’intégration sans portée/budget correspondants.
