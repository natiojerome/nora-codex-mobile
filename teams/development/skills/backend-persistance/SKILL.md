---
name: backend-persistance
description: "Modifier stockage et transitions durables avec transactions, isolation, versions, idempotence et reprise."
---

# Implémenter une transition persistante

Identifier propriétaire, invariant et états avant/après. Relever les lecteurs, écrivains, versions de données et missions déjà figées.

1. Encadrer l’effet local et son reçu dans la même transaction. Réutiliser son client SQL ; ne pas emprunter une autre connexion au pool au milieu d’une opération atomique.
2. Lier idempotence au compte et à l’empreinte des arguments. Employer version/CAS, bail et fencing là où plusieurs exécutants peuvent réellement agir.
3. Préserver isolation et autorité après reprise. Une réponse perdue après commit ne permet pas de rejouer librement l’effet ; un bail expiré n’autorise pas un ancien worker à écrire.
4. Pour une migration, vérifier anciens/nouveaux lecteurs et conversion reprise sans doublon. Un rollback de code doit savoir lire les nouveaux formats ; sinon rendre la limite explicite.
5. Exécuter les contrôles SQL du dépôt sur base temporaire dédiée, avec petit pool, concurrence, conflit ou redémarrage selon l’invariant. Nettoyer même en échec.

Livrer transition/contrats, migration si requise, preuves d’isolation/reprise et limites. Aucune base utilisateur utilisée comme fixture destructive. Les achats ou effets fournisseur ne deviennent pas atomiques par une transaction SQL locale.
