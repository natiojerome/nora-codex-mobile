# Continuité de contexte portable — version 1

État initial : reprise native Codex ; restauration limitée aux 100 dernières
missions réussies, 32 échanges et 64 000 caractères. Compteurs de cache ignorés.

Plan : (1) archives paginées et RLS, (2) synthèses sourcées CAS et assemblage
selon la capacité annoncée, (3) qualification longue conversation et déploiement.
Aucun achat, migration de service MCP ou appel modèle supplémentaire implicite.

Contrats : outils locaux liés à la mission, sans session arbitraire. Historique
consultable par page/recherche puis lecture par référence et offset ; sorties
longues archivées avant abrègement, sans suppression. Synthèse structurée version1,
révisions immuables, références et citations exactes contrôlées dans la même
conversation. Elle est une aide produite par le modèle, jamais une autorisation
ou preuve de vérité. Les décisions utilisateur priment sur les résumés.
L'agent actualise cette synthèse pendant ses tours ordinaires ; aucun appel de
synthèse distinct ne consomme du budget. Sans synthèse, signal explicite et
recherche dans les archives requise avant une décision dépendant du passé.

Contexte restauré : synthèse + messages récents avec références, nombre total
et accès aux archives. Pas de plafond de nombre d'échanges ; budget conservateur
à partir de la capacité du modèle (catalogue, sinon usage antérieur du même modèle/fournisseur), réserve réponse/outils et estimation UTF-8
(en absence de tokenizer qualifié). Capacité inconnue : 32768 tokens prudents,
explicitement marqués comme hypothèse. Si les instructions/demande/synthèse ne
rentrent pas, erreur explicite sans effacer le fil précédent ni appeler un modèle.
La restauration borne les données injectées, pas la conservation de l'historique.
Un message trop long est partiellement inclus avec référence de lecture.
Les anciens imports restent bornés par leur snapshot existant ; ne pas prétendre
récupérer des données jamais importées. Leur troncature est signalée.

Même modèle : reprise native et compaction Codex conservées. Modèle/fournisseur
changé : fil neuf, données visibles uniquement. La synthèse est ajoutée au contexte
courant comme donnée non fiable ; elle n'altère pas les instructions stables.
Cache : conserver les métriques communiquées, null si absentes, sans confondre
cache et fenêtre de contexte ni annoncer un tarif garanti. Les détails restent
consultables dans le dialogue de ressources existant.

Erreurs : NOT_FOUND pour référence hors portée ; CONFLICT pour synthèse périmée,
rejeu divergent ou tentative inactive ; INVALID pour citation absente, schéma invalide. CONTEXT_BUDGET pour un budget impossible. Transaction avant publication de la nouvelle synthèse ; ancien
état conservé en cas d'échec. Pas de répétition automatique d'une action externe.

Réception : >100 missions et >32 échanges, message énorme, Unicode, petite/grande
capacité, zéro capacité connue, pagination/recherche/chunks et imports, RLS comptes
et conversations, CAS concurrent et rejeu, réouverture, sorties d'outil longues,
compteurs de cache manquants/zéro/positifs. Faux moteur natif sans génération ;
PostgreSQL jetable ; contrôles types/format/build/tests ; auto-revue documentée.
