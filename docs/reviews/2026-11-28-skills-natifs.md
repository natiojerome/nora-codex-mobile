# Auto-revue — plan d’intégration et skills natifs

## Périmètre

Révision des specs et de l’état livré ; premier lot vertical : catalogue et activation des
skills via le protocole natif, sans copie des fichiers ni installation automatique de skills.
Aucun changement de design ou de permissions d’exécution. Hors lot : création/import,
association aux projets, personnalité, délégation, exécution des dépendances du skill.

## Frontières et code

- Port NativeSkills et erreurs typées ; adaptateur Codex séparé, RPC natif mutualisé avec
  le broker et garde de mutation commune. Transport Unix factorisé, pas de proxy libre.
- Validation stricte à la passerelle et au contrôleur privé ; cookie propriétaire et origine
  conservés. Aucun chemin libre, URL d’icône native ou message d’erreur brut n’est envoyé au client.
- Workspaces résolus dans la racine autorisée, chemins canoniques des skills confinés,
  symlinks sortants filtrés. Identifiants opaques, liste bornée, avertissements génériques.
- Révision inclut catalogue et métadonnées du config.toml ; relecture si changement pendant
  la découverte. Les modifications concurrentes ne sont pas remplacées silencieusement.
- Après requête native de mutation : erreur ou état impossible à confirmer → OUTCOME_UNKNOWN,
  aucune réémission automatique. L’UI bloque les modifications tant que l’état n’est pas relu.
- Activation prise en compte aux prochains chargements ; les instructions déjà dans un
  historique ne disparaissent pas. Aucun droit supplémentaire ni script lancé par le switch.
- Recherche et filtres locaux, détails en overlay, erreurs/chargement/état vide distincts.
  Le cache est invalidé à la déconnexion et au changement de workspace ; détails fermés en quittant la vue.
- Icône puzzle pour Skills, conformément aux conventions UI. Apparence Onde conservée.

## Organisation et outillage

Plan et critères : docs/PLAN-INTEGRATION.md et specs/SKILLS-NATIFS.md.
Anciennes affirmations Station claire/128 routes et serveur non provisionné corrigées.
Point d’entrée npm test:ui remplacé : l’ancien station.mjs attendait un logo image supprimé
et des contrôles historiques. Les huit suites actuelles sont désormais le contrat CI unique,
sans répétition de suites ni dépendance à des maquettes.
Playwright installé dans les capacités de l’assistante ; l’outillage runtime du projet reste
TypeScript, Prettier, node:test, PostgreSQL isolé et Playwright déjà épinglés.

## Vérifications et limites

Tests RPC/Unix/HTTP couvrant chemins, identifiants, versions, busy, concurrence, résultat
inconnu, origine et propriétaire. Qualif native dans HOME temporaire, on/off relu dans
un deuxième processus et changement hors bande reconnu ; SKILL.md et réglages sans rapport
préservés. Aucun turn/start ni appel LLM.

Suite PostgreSQL lancée sous l’opérateur root dans un conteneur temporaire, sans rebuild,
car nora n’a volontairement pas accès au socket Docker. Aucun droit Docker ajouté ni base
existante ciblée. Navigateur : recherche/filtres, injection échappée, switch, conflit et
reprise, mobile/desktop ; CI basée sur les suites réellement maintenues.

Les preuves ne qualifient ni l’exécution d’un skill par un LLM, ni ses outils éventuels.
Ce sont des comportements d’un lot ultérieur. Auto-revue, pas de revue indépendante.

## Résultat de livraison

- check, format:check, build, npm test : réussis (28 pass, 1 groupe SQL séparé).
- PostgreSQL temporaire : 12 tests réussis.
- Huit suites UI réussies ; Skills rejouée après correction du titre document et
  de la conservation du contexte projet lors du rechargement.
- Contrôles build produit (3 tests Python), unités systemd et diff : réussis.
- Broker et worker au repos mis à jour, passerelle et statiques publiés ; Caddy validé.
- Qualification déployée en lecture seule réussie : catalogue natif de 5 skills, accès
  propriétaire, mobile 320/390 et desktop 1440, aucun appel modèle ni écriture métier.
  Session QA révoquée. Preuve : qualification/ui/onde-product/live.json.
- Captures Skills déployées relues ; apparence Onde et absence de débordement conservées.

La révision détecte les changements observés avant l’écriture ; elle ne constitue pas
un verrou distribué avec un processus Codex externe modifiant config.toml exactement
entre la dernière lecture et l’appel natif. La sérialisation locale et la relecture
réduisent ce risque ; aucun mécanisme CAS natif n’est revendiqué.
