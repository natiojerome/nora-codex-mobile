---
name: backend-api
description: "Implémenter un contrat API, sa validation et son autorité avec erreurs et pagination explicites."
---

# Implémenter une frontière API

Entrées : intention métier, appelants, contrat existant et autorité réellement disponible.

1. Dériver compte, projet et conversation de la session/du contexte autorisé. Un identifiant ou chemin fourni par le client n’établit aucun droit.
2. Définir entrée/sortie et erreurs observables ; valider types, champs inconnus, pagination, tailles et curseurs aux frontières. Ne pas copier un SDK fournisseur dans le contrat métier.
3. Pour une écriture, préciser version attendue, identité d’opération, effet et reçu. Refuser même clé avec arguments différents. Distinguer refus connu et résultat inconnu.
4. Appeler le domaine via ses ports et traduire les erreurs sans exposer credential, diagnostic brut ou donnée d’un autre compte.
5. Vérifier appel autorisé, non authentifié, autre compte, entrée incorrecte et conflit pertinent. Tester la passerelle navigateur/origine lorsqu’elle est concernée.

Retourner contrat, implémentation ciblée, scénarios/résultats et compatibilité des appelants. Une modification SQL nécessaire doit aussi conserver transactions/isolation ; une simple lecture ne justifie pas une nouvelle mécanique de file.
