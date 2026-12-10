# Revue technique du 10 décembre 2026 — périmètre et réception

Deux livrables distincts : rapport technique et correctifs prouvés ; rapport
design/UX en lecture seule. Pas de modification CSS, de composition visuelle,
de navigation produit ou de suggestion UX appliquée dans cette tranche.

Inventaire : app (comptes/profils, conversation/historique/archives, file/reprises,
modèles/voix, fichiers/PJ, projets/mémoire, skills/agents/bibliothèque, tâches,
événements/webhooks/notifications, MCP et données privées) ; dix packages serveur
MCP/portail, dont services moins directement utilisés par cette app (mail,
recherche, facturation). Distinguer tests courants, tests anciens et non rejoués.
Pas de promesse de couverture exhaustive ou de certification sécurité.

Plan : inventaire/mesures et contrôles de référence ; reproductions synthétiques
des défauts ; corrections minimales avec tests de non-régression ; contrôles et
revue du diff ; publication compatible et rapports séparés. Pas d'installateur,
de CI GitHub, de génération LLM réelle ou de mutation des données réelles.

Points à reproduire avant correction :
- le budget de réponses privées ponctuelles est contrôlé à la création mais pas
  à la modification ; sérialiser l'admission et calculer les deltas sans rescanner
  toutes les valeurs à chaque ajout ; suppression/expiration doivent libérer le budget ;
- une réponse de liste conversations retardée ne doit pas traverser un changement
  Actives/Archives ou de profil et écraser le curseur courant ;
- création Vault ordinaire : une écriture OpenBao suivie d'un rollback SQL ne doit
  pas créer un second objet au rejeu ; garder les reçus historiques et comparer
  les valeurs JSON canoniquement, y compris les objets imbriqués ;
- une dépendance transitive faible du portail est signalée par npm audit : appliquer
  un correctif compatible et vérifier les ressources publiques sans changement UX.

Contrats existants conservés, aucune migration implicite. Erreurs sûres et versions
inchangées lors d'un refus ; concurrence, refus croisés, réponses perdues,
expiration/reprise et vrais PostgreSQL/OpenBao testés sur installations jetables.
Les limites et refactorisations plus larges seront motivées dans le rapport,
pas introduites pour satisfaire un quota de modifications.
