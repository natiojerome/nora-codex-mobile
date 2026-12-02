# Auto-revue — reprise des anciens profils navigateur

Auteur de l'implémentation ; pas une revue indépendante.

## Cause reproduite et portée

Le navigateur synthétique contenant un champ ancien `voice` dans ses préférences
reçoit INVALID400 du véritable validateur HTTP ProfilePreferences. L'exception
sort de sessionState/hydrateStore avant loadEngine : authentifié mais moteur nul,
le rendu affiche alors Configurer Nora. Le test avant correctif échoue à atteindre
le QG, comme le signalement. Le contrôle HTTPS avec un navigateur neuf ne couvrait
pas cet état. Le stockage du navigateur de Jérôme n'a pas été lu : la reproduction
qualifie ce mécanisme, pas le contenu exact de ses anciennes données.

## Contrôles de correction

- La reprise des préférences en échec ne bloque plus la lecture du moteur. Une
  expiration d'authentification continue de sortir du parcours authentifié.
- Module pur legacy-profile : projection sur les champs du contrat, validation
  des identifiants/tailles/dates, conversion des dates en ISO, sans corps de
  prompt tronqué. Les données non importables restent dans la sauvegarde brute
  locale ; aucun effacement du localStorage n'est demandé.
- Sauvegarde avant projection, y compris si aucun élément ancien n'est importable.
  Une sauvegarde existante n'est pas écrasée.
- Un ancien import est corrigé uniquement après reçu absent ET rejet explicite
  INVALID400. L'original est sauvegardé et le nouveau payload reçoit une nouvelle
  clé. Un reçu présent interdit le renvoi ; réseau/503 ne change pas la clé.
- Un import encore en attente empêche une deuxième migration depuis le cache.
  La perte de réponse du nouvel import est réconciliée par son reçu au rechargement.
- L'erreur HTTP400 générique ne prétend plus que le moteur a refusé une lecture
  de données ou une synchronisation de préférences.

## Preuves et limites

Huit scénarios navigateur utilisent le vrai validateur HTTP et un stockage
synthétique : anciennes préférences, ancien import refusé, lecture indisponible,
issue inconnue, reçu déjà présent, données toutes non importables, réponse de
réparation perdue, types anciens incorrects. Rechargement sans doublon et sauvegarde brute vérifiés.
Les champs non importables ne sont pas automatiquement réinterprétés comme des
prompts exécutables. Aucun schéma/API backend, permission ou accès fournisseur
n'est changé. La qualification ne modifie pas les préférences utilisateur réelles.
