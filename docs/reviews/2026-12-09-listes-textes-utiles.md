# Auto-revue — listes actualisables et textes utiles

Périmètre : docs/specs/LISTES-ACTUALISABLES-ET-TEXTES-UTILES.md. Auto-revue du diff ;
aucune revue indépendante revendiquée.

- L’inventaire distingue les vraies listes des pages de navigation, formulaires
  et sélecteurs. Aucun contrôle ajouté sans lecture raccordée. Toutes les nouvelles
  actions utilisent le même rendu et le même slot de l’en-tête.
- `reloadProfileLists` utilise la file du store, vérifie le préfixe et conserve
  les versions ; il lit uniquement /preferences. La migration et la réconciliation
  de hydrateStore/refreshStore restent dans leurs parcours existants.
- `refreshPage` conserve un seul retour lié à l’URL/profil, le réinitialise en
  quittant la page et ignore les fins tardives. Les doubles clics sont bornés.
  Recherche des demandes et recherches/onglets existants restent conservés.
- Les sources des sessions et du compte sont relues en explicitant la fraîcheur
  du statut des services. Les attentes/erreurs de sauvegarde restent affichées,
  sans notice normale de succès. Une panne n’est pas transformée en liste vide.
- L’équipe garde ses données en cas d’échec de relecture. Fournisseurs utilise
  un appel explicite strict, sans changer les lectures de démarrage ; erreur visible,
  anciennes lignes conservées, aucune erreur tardive d’un autre profil remontée.
- Les suppressions de texte sont explicites : Prompts liste/formulaire, état normal
  de sauvegarde, descriptions Outils, pied Agents/Skills, titre Fournisseurs et
  descriptions génériques d’historique/corbeille. Les titres métier ne sont pas filtrés.
- Les tests attendent l’état chargé avant de simuler une panne ou de retenir une
  lecture. Cela distingue l’erreur de rafraîchissement d’un échec de démarrage.

Preuves spécifiques : output/playwright/list-refresh.
Tests sur services de qualification, aucun modèle réel requis.


Contrôles check/build/format et 128 tests passés (1 opt-in ignoré). Suites
list-refresh, dev-team, engine-setup, Onde et desktop-routing passées. Les erreurs
natives d’authentification ne sont affichées qu’une fois : la page masque l’erreur
locale lorsque le dialog fournisseur la présente déjà. Ce défaut a été corrigé
avant publication. Les lectures différées de qualification attendent la page
chargée avant l’injection d’une panne, pour tester le bon état produit.
Captures relues : Prompts 1440 px, Conversations remplies 320 px. Aucun défaut
bloquant restant ; pas de revue indépendante revendiquée.
