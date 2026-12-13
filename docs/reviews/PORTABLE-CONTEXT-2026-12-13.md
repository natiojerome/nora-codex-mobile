# Continuité de contexte — auto-revue du 13 décembre 2026

Revue effectuée par l’agent implémenteur, pas une revue indépendante.

## Résultat et contrat

Suppression des limites de restauration 100 missions / 32 échanges / 64 000
caractères. Les archives de messages sont paginées, cherchables et lisibles par
référence/chunk ; une sélection récente tient dans un budget conservateur selon
le modèle. Les échecs restent identifiables, sans transformer une réponse absente
en succès. Une très longue demande reste référencée et partiellement injectable.

Quatre outils locaux : nora_history, nora_history_read, nora_context_read et
nora_context_save. Synthèse structurée version1 avec citations exactes, contrôle
de portée, CAS, rejeu stable et révisions immuables. Référence UUID indépendante
du moteur pour les sorties d’outils enregistrées. Les longues sorties dynamiques
sont archivées après expurgation et avant abrègement ; le modèle peut relire leur
contenu. Sorties natives disponibles via aggregatedOutput, avec commande/statut,
archivées également. Les spécialistes peuvent relire leurs propres archives,
sans accès aux autres conversations ni permission externe supplémentaire.

Le modèle maintient la synthèse avec ses outils pendant les tours ordinaires ;
aucune génération de maintenance supplémentaire ou bascule payante. Une synthèse
peut être absente ou imparfaite : l’archive et ses sources restent nécessaires.
Contrôler l’existence d’une citation ne démontre pas la vérité de l’affirmation.

## Constats de revue et corrections

- L’injection initiale devait tenir compte des instructions, schémas d’outils et
  demande transformée. Ils sont réservés avant sélection, avec marge de réponse.
- Aucun message énorme ne doit conduire à un contexte vide sans référence.
- Pas de plafond de pages : lecture jusqu’au budget. Assemblage sans
  sérialisation quadratique de tout l’historique à chaque ajout.
- Une ancienne tentative ne peut lire les résultats/synthèses d’une demande plus
  récente du même fil, ni remplacer sa synthèse par un état ancien. Cas testé.
- Les sorties archivées d’un spécialiste doivent rester relisibles par lui ;
  outils de lecture présents, synthèse coordinatrice non imposée aux spécialistes.
- Les clés de sorties incluent phase, fil et tentative pour éviter une collision
  entre travail et synthèse du même run, même avec des identifiants RPC réutilisés.
- Le cache absent doit rester inconnu, distinct de zéro. Valeurs négatives,
  infinies ou supérieures à l’entrée rejetées pour la lecture de cache.
- Budget impossible : CONTEXT_BUDGET visible, aucun checkpoint remplacé avant
  construction du contexte. Pas de suppression du fil ou génération de repli.

## Limites explicites

L’estimation utilise les octets UTF-8 comme majoration prudente ; ce n’est pas un
tokenizer ni un compteur de facturation. Capacité : catalogue, puis compteur natif
antérieur du même fournisseur/modèle ; sinon hypothèse prudente de 32768 tokens,
indiquée dans les détails. Le moteur conserve sa compaction native en continuation.
Le cache n’économise ni les places de contexte ni nécessairement tout le coût.

Les imports restent limités au snapshot déjà importé, dont la troncature est
signalée. Les anciens journaux natifs sont préservés, pas réindexés implicitement
avec leur raisonnement opaque. Les nouvelles archives ne peuvent recréer une
sortie déjà tronquée en amont par un fournisseur ou Codex. L’archive refuse
explicitement une sortie de plus de quatre millions de caractères, sans la
présenter comme sauvegardée. La synthèse reste courte (18 000 caractères JSON),
pas un second historique complet. Pas d’index vectoriel ni dépendance nouvelle.

## Qualification

Preuves : output/qualification/portable-context-2026-12-13 et
qualification/ui/portable-context. Tests unitaires, PostgreSQL temporaire dédié,
faux protocole natif, acceptation réelle des quatre schémas natifs sans credentials
ni turn/start, ressources UI aux quatre largeurs et HTTPS après publication.
Aucun appel modèle réel effectué : la qualité sémantique d’une synthèse produite
par chaque fournisseur n’est pas certifiée par ces essais.

[Contrat](../specs/PORTABLE-CONTEXT.md).
[Protocole officiel Codex](https://learn.chatgpt.com/docs/app-server).

Un premier essai UI a échoué au chargement initial des bulles, sans erreur JS
collectée. Le rejeu isolé, après stabilisation des bundles, a réussi sans changer
les assertions ni allonger les délais. Une cause produit n’a pas été démontrée ;
les preuves finales distinguent cet essai de la qualification réussie.

Publication portable-context-20261213 : 209 tests unitaires passés, un SQL opt-in
ignoré, 39 tests PostgreSQL réussis sur conteneur temporaire supprimé. Types,
835 frontières, format et build réussis. Deux suites UI, captures320/390/768/1440
relues à390, HTTPS réel et fichiers JS identiques aux artefacts compilés. Quatre
outils annoncés ; huit entrées du Snake lisibles en production, modèle inchangé.
Migration022 additive sous porte d’admission sans mission active ; quatre
services actifs et anciennes releases conservées. Backups chiffrés hors hôte
avant/après déchiffrés et archives/SQL relus ;85 fichiers compte/config identiques.
Session QA révoquée, zéro génération et zéro écriture métier pendant le probe.
