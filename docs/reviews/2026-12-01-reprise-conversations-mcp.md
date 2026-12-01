# Auto-revue — reprise des conversations MCP

Revue du diff et des contrats, par l'agent implémenteur ; pas de revue indépendante.
Périmètre : [spec](../specs/REPRISE-CONVERSATIONS-MCP.md).

## Points corrigés avant livraison

- La publication automatique pouvait envoyer le prompt en attente avant que le
  worker vérifie la séquence source. Les imports attendent maintenant la fin de
  la mission pour publier ; les fils ordinaires gardent leur fonctionnement.
  Test PostgreSQL forçant la prochaine échéance pendant que le prompt est en file.
- Un retry de requête déjà acceptée pouvait être refusé par le contrôle « occupé ».
  Le reçu du compte est vérifié avant de refaire ce contrôle ; aucune nouvelle mission.
- Après une réponse d'import perdue, l'UI réconcilie la liaison, sans nouvel UUID.
  L'annulation ferme vraiment l'overlay, même après un rafraîchissement du statut.
- Comparer du JSON brut pour un projet donnait de faux conflits après passage par
  JSONB : comparaison structurelle namespace/id.
- Le lien vers l'original était redirigé vers le fil importé : distinction explicite
  d'une liaison importée pour pouvoir inspecter la source.
- Retour arrière : une release sans support d'import est refusée si des imports
  existent. Le contrôle échoue aussi si la lecture de la base échoue.

## Frontières et cohérence

Identité issue du profil serveur, RLS sur les imports, session/import/liaison dans
une transaction avec verrou par compte/source. Les chemins et l'historique ne
viennent jamais du navigateur. Le projet est relu avec les accès du compte.
Réponses MCP limitées à 4 Mio avant décodage ; issue d'écriture surdimensionnée
conserve l'état inconnu au lieu de susciter une répétition aveugle.

L'historique reste une donnée séparée : aucun faux run, permission, credential ou
métrique importés. Messages système/outils/interrompus consultables, exclus du
contexte de reprise. Premier thread natif restauré aussi sans checkpoint, puis
reprise existante après changements de réglages. Marqueur durable si turn/start
échoue. Les contenus sont échappés dans l'interface et présentés comme données
non fiables au modèle ; cela ne constitue pas une garantie contre toute injection.

## Limites assumées

Instantané, pas de fusion ni rafraîchissement automatique d'un fil déjà importé.
64 derniers messages, 64 000 caractères ; le contexte moteur garde jusqu'à
32 échanges dans la même borne. Une fenêtre sans demande utilisateur complète
est refusée. Pièces jointes non importées. Modèle courant et lecture seule initiale.
Source relue avant soumission et exécution ; pas de bail distribué pendant tout le
run LLM. Une écriture distante ultérieure peut encore produire un conflit de
sauvegarde, sans écrasement silencieux. Pas d'extension de la délégation/voix.

## Validation

Types/frontières, format, build et tests backend ; base PostgreSQL temporaire,
isolation native sans génération ; suites UI et contrôle de géométrie à quatre
formats. Une tentative PostgreSQL exécutée sous concurrence avec les navigateurs
n'a pas terminé proprement ; rejouée seule avec succès, puis avec isolation native.
Le test UI historique a été actualisé pour le nouveau titre de la vue distante.
Une régression UI lancée pendant une reconstruction du bundle a aussi échoué ;
les 18 suites ont ensuite été rejouées sur un bundle figé et passent toutes.
Les résultats finaux et le contrôle MCP réel sont consignés dans QUALIFICATION.md
et qualification/conversation-import. Aucun modèle réel appelé pour ce lot.
