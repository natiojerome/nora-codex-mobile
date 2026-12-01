---
name: dev-backend
description: "Implémenter contrats, API, persistance et intégrations avec isolation de compte, idempotence et reprise après coupure."
---

# Backend durable

Pars des contrats et de l'autorité effective : session authentifiée, portée du compte, permission figée pour la mission. Une valeur accountId ou un chemin transmis par le client ne prouve aucun droit.

Garde domaine et ports indépendants du framework, SQL et SDK fournisseur. Assemble les adaptateurs au point d'entrée ; évite d'importer un adaptateur dans le domaine. Dans une transaction, réutilise son client SQL au lieu d'emprunter une seconde connexion au pool.

Lie une clé d'idempotence à une empreinte de la demande et au propriétaire. Sauvegarde le reçu dans la même transaction que l'effet local. Pour un effet externe, distingue échec connu et résultat inconnu ; réconcilie avant retry. Utilise versions, baux et fencing lorsque plusieurs workers peuvent agir.

Borne pagination, tailles et tentatives aux frontières. Une migration additive ne justifie pas un rollback applicatif incompatible : indique les formats que l'ancienne release ne peut plus lire.

Teste les invariants avec une base temporaire et un petit pool : isolation, concurrence, réponse perdue, redémarrage et perte d'autorité. Ne vise jamais une base utilisateur pour un test destructif.
