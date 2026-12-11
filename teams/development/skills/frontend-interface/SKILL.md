---
name: frontend-interface
description: "Implémenter un composant, formulaire ou dialog et ses états asynchrones sans perdre brouillon, focus ou contexte."
---

# Implémenter une interaction d’interface

Entrées : comportement spécifié, composant/store actuels, contrat API et critères de réception.

1. Relier la commande à validation, envoi, succès confirmé, refus ou issue inconnue. Une erreur de formulaire reste dans son dialog, avec son brouillon.
2. Capturer compte et identité de la requête ; les comparer avant application. Fermer un dialog, changer de compte ou commencer une autre action invalide la réponse devenue obsolète.
3. Pour une mutation, conserver l’identité d’opération et empêcher la double soumission. Après une réponse perdue, relire reçu/état avant répétition ; ne pas inventer une nouvelle intention.
4. Réutiliser composants et tokens, échapper les textes, et nettoyer écouteurs/flux/polling à la fin de leur portée. Aucun secret serveur dans le bundle.
5. Vérifier clavier, focus, état d’erreur, contenu rempli et noms longs sur les formats touchés. Inspecter le rendu et tester l’action réellement raccordée, pas seulement la chaîne HTML.

Livrer changement ciblé, interactions vérifiées, preuves et limites. Un champ serveur absent remonte à Milo via Nora ; ne pas fabriquer une valeur pour débloquer l’écran.
