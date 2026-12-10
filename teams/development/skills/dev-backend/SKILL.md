---
name: dev-backend
description: "Implémenter API, persistance et adaptateurs avec isolation, idempotence et reprise."
---

# Implémenter un traitement serveur durable

## Entrées et invariants

Identifier la demande, le contrat exposé, les appelants et les effets persistants.
Écrire l’invariant avant de choisir un mécanisme : propriétaire de la donnée,
état autorisé et résultat attendu après réussite, panne ou répétition.

## Construction

1. Dériver le compte et le contexte depuis la session authentifiée. Un accountId,
   projet ou chemin envoyé par le client n’établit aucun droit. Valider les champs
   aux frontières et borner listes, tailles et tentatives.
2. Placer les règles métier derrière des ports ; conserver SQL/framework/SDK dans
   les adaptateurs, assemblés à l’entrée. Réutiliser la transaction courante : ne
   pas emprunter une autre connexion au pool au milieu d’une opération atomique.
3. Lier la clé d’idempotence au propriétaire et à l’empreinte des arguments. Le
   reçu local et l’effet local se valident ensemble. Même clé avec arguments
   différents : conflit, pas écrasement du reçu.
4. Pour un effet externe, persister tentative et état avant/après l’appel selon
   le contrat. Distinguer refus certain et résultat inconnu ; réconcilier avant
   reprise. Employer version, bail et fencing lorsque plusieurs exécutants peuvent
   réellement agir, sans ajouter ces mécanismes à une lecture simple.
5. Si un format change, définir migration et compatibilité avec anciennes releases
   et missions figées. Une migration additive peut rendre un ancien code incompatible ;
   vérifier ce qu’un retour arrière saura lire avant de le promettre.

## Validation et sortie

Tester les invariants touchés : autre compte, concurrence, conflit de version,
réponse perdue ou redémarrage selon le risque. Le SQL se vérifie sur base temporaire
avec un pool borné, jamais sur une base utilisateur. Suivre les contrôles du dépôt.

Retourner contrat et états d’erreur, correctif, migration si requise, résultats
observés et limite de reprise. Le design visuel revient à Lin/Iris ; les choix
transversaux non résolus à Atlas via Nora.
