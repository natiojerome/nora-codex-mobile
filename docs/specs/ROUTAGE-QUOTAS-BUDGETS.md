# Routage, télémétrie et limites — tranche initiale

## Parcours et état réel

L'essai ChatGPT réel a exécuté un plan avec Iris et une synthèse Nora (deux phases
parent, une tentative enfant), mais la vérification HTTP a révélé un refus de
lecture d'enfant : Missions.get vérifiait sa session interne via le lecteur public.
Corriger en validant la conversation parente, sans rendre les sessions internes
modifiables/publiables. Couvrir lecture, événements et isolement par compte.

## Contrats

- Télémétrie ChatGPT obtenue par account/rateLimits/read du broker du profil :
  durées effectives, pourcentages, reset et fraîcheur, limites par identifiant.
  Aucun usage des quotas du chat de développement comme quotas du produit.
  Absence de fenêtre ou méthode non supportée = indisponible, jamais une valeur
  inventée. Aucun reset automatique et aucun envoi de notification externe.
- Dernier contexte observé : inputTokens du dernier appel / modelContextWindow
  si tous deux fournis par Codex ; pas de ratio tiré du cumul des tokens du fil.
- Chaque spécialiste hérite du modèle du fil, choisit un modèle explicite ou un
  modèle OpenRouter gratuit avec outils et contexte suffisant. Les tarifs inconnus
  ne prouvent pas la gratuité. Catalogue relu avant une route gratuite ; pas de
  basculement automatique vers un modèle facturé. Le choix est figé au plan.
- Une route facturée différente du modèle hérité nécessite une autorisation de
  routage payant dans les limites du profil. Les réglages du fil restent inchangés.
- Budget en nombre de départs de runs via API par jour UTC, réservé atomiquement avec le
  claim ; inclut les départs dont l'issue est inconnue, pas seulement les succès.
  ChatGPT abonnement distinct ; aucun plafond monétaire garanti sans borne de
  sortie/coût qualifiée. L'interface nomme cette limite « départs de runs API/jour ». Un run peut comporter plusieurs requêtes modèle
  et appels d’outils ; ce compteur n’est pas un nombre de requêtes HTTP.
- Cooldown de fournisseur par compte, basé sur les erreurs structurées réelles.
  Pas de boucle de rejeu sur des effets d'écriture incertains. Les anciennes règles
  maxAttempts et réconciliation restent applicables. Pas de fallback payant.

## Réception

Tests sans LLM pour normalisation, compteurs concurrentiels/RLS, reprise, blocage
sur budget/cooldown et tarif inconnu ; modèle figé par enfant, pas d'escalade.
Télémétrie et réglages en overlay mobile, erreurs locales et chiffres indisponibles
explicites. Essai réel autorisé via --live, abonnement ChatGPT exclusivement,
lecture seule, une tâche courte ; aucun appel API facturé. Sauvegardes privées,
migrations additives, revue et contrôles HTTPS avant annonce disponible.

## Sources et limites techniques

Contrat App Server : https://developers.openai.com/codex/app-server/ ; vérifié
également contre le schéma généré par le Codex installé, sans génération LLM.
account/rateLimits/read fournit les fenêtres effectives ;
thread/tokenUsage/updated fournit last.inputTokens et modelContextWindow.
Le choix de modèle est figé au plan ; les limites et l'autorisation de routes
facturées sont revérifiées au claim. Le contexte requis du sélecteur est une
estimation en octets avec marge, pas une tokenisation certifiée par fournisseur.
Les quotas d'API tiers non exposés sont indiqués indisponibles.

Le contrôle post-déploiement --live --verify-existing relit uniquement la fixture
de l'essai réel déjà réussi, puis la réarchive : zéro nouvelle génération.
Il ne doit pas être confondu avec un second essai réel du nouveau routage gratuit.
