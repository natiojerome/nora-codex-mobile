---
name: dev-frontend
description: "Implémenter les interactions navigateur, la navigation et les états asynchrones."
---

# Implémenter une interaction navigateur fiable

## Avant modification

Relever la route, les composants/store et le contrat API utilisés, le comportement
attendu et le scénario qui échoue. Lire les conventions du workspace. Une réponse
exemple n’autorise pas à inventer un champ serveur manquant.

## Implémentation

1. Relier l’action à un état explicite : validation, envoi, succès confirmé,
   refus ou résultat inconnu. Montrer les erreurs dans le dialog concerné et
   conserver le brouillon tant que la réussite n’est pas établie.
2. Pour une mutation, garder l’identité d’opération et empêcher les soumissions
   simultanées. Après une réponse perdue, relire le reçu/état avant répétition ;
   ne pas créer une nouvelle intention pour masquer une incertitude.
3. Capturer compte, conversation/route et identité de la requête ; les comparer
   avant d’appliquer sa réponse. Invalider une lecture quand son dialog ferme ou
   qu’un contexte change. Une réponse ancienne ne restaure pas l’ancien profil.
4. Préserver l’identifiant du fil dans navigation, retour, rechargement et liens
   vers réglages/prompts. Une nouvelle vue ne crée pas implicitement un autre fil.
5. Réutiliser composants/tokens ; échapper les données avant insertion HTML.
   Aucun secret serveur dans le bundle ou le stockage navigateur. Nettoyer
   écouteurs, flux micro et polling lorsque leur portée se termine.

## Vérification ciblée

Exécuter le parcours utile et un échec lié au changement : double clic, réponse
retardée, retour ou fermeture pendant chargement selon le cas. Vérifier clavier,
focus, noms longs, scroll et géométrie sur petit écran et desktop si concernés.
Utiliser les tests existants ; ajouter une régression seulement si elle vérifie
un comportement utile, pas la chaîne HTML de l’implémentation.

Livrer fichiers modifiés, comportement obtenu, commandes/résultats, captures
réellement rendues et limites. Si le serveur manque d’un contrat, retourner le
besoin précis à Nora/Milo au lieu d’ajouter une donnée fictive.
