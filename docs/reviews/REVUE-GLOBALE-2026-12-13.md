# Nouvelle Nora · Revue du 13 décembre 2026

**Décision proposée.** D’abord fiabiliser ce que Nora affirme et ce qu’elle permet de reprendre. Ensuite alléger le chat et transformer « Aujourd’hui » en point de reprise. Garder la direction visuelle actuelle, l’identité de Nora et les contributions de l’équipe dans sa réponse.

Le test le plus parlant est celui d’une vérification qui attend depuis plusieurs jours. Le badge affiche une non-lue, le filtre répond « Tout est à jour » et la notification disparaît à nouveau après actualisation. Ajouter plus d’alertes avant de corriger cette incohérence augmenterait le bruit.

[Mesures et scénarios](nora-2026-12-13/mesures.json) · [Accueil](nora-2026-12-13/accueil.png) · [Chat mobile](nora-2026-12-13/mobile.png) · [Chat bureau](nora-2026-12-13/bureau.png)

## 1. Les corrections qui changent l’usage

Les trois premiers incidents sont reproduits dans Chromium sur le code compilé avec des réponses serveur simulées. Les actions, l’ordre des écrans et les requêtes sont réels. Aucun résultat de test ne constitue une attribution de cause à un incident historique du compte.

### 1 · Un envoi en conflit peut bloquer le suivant

**Reproduit.** Envoyer A, recevoir HTTP 409 CONFLICT, saisir B et appuyer sur Envoyer, puis « Vérifier cet envoi ». Le navigateur a envoyé A deux fois avec l’ancien contenu et garde la demande en attente. B reste en brouillon. Le dialogue propose encore de vérifier A, avec deux retours d’erreur visibles. Aucun doublon serveur n’a été démontré. [Capture](nora-2026-12-13/conflit.png)

La clé est unique dans l’onglet pour le profil courant. Le contrôle réutilise le POST d’origine. Un 409 ordinaire conserve l’attente, y compris si le dossier du fil a changé entre-temps. Le serveur possède déjà des reçus. Une fermeture d’onglet peut faire perdre l’indice local.

**Correction.** Proposer une lecture du reçu autorisée pour le profil, en distinguant accepté, rejet définitif, encore en traitement et résultat inconnu. Après rejet certain, libérer les pièces réservées, rouvrir le bon fil et proposer de corriger le contenu. En cas d’incertitude conserver la clé et empêcher un nouvel effet identique. Permettre l’envoi dans un autre fil indépendant. Afficher l’état à côté du message, avec une seule action pertinente.

**Réception.** Simuler accusé perdu après acceptation, conflit de dossier, fichiers réservés, rechargement, changement de compte et deux fils. Une seule mission après accusé perdu, B intact, aucune action incertaine répétée sans rapprochement.

Sources · [actions.ts](../../apps/web/src/actions.ts#L218), [gestion des erreurs](../../apps/web/src/actions.ts#L353), [réservations](../../server/interfaces/http/browser.ts#L1397), [reçus SQL](../../server/modules/storage/postgres/missions.ts#L30).

### 2 · Une alerte non lue peut être cachée

**Reproduit.** Avec 50 notifications lues et une 51e non lue, « Non lues · 1 » affiche « Tout est à jour ». « Afficher la suite » fait apparaître la vérification. Elle disparaît lors du rafraîchissement suivant, sans avoir été marquée lue. [Capture](nora-2026-12-13/notifications.png)

La vue filtre la première page en mémoire. La passerelle et le serveur acceptent déjà `unread=true`. Le rafraîchissement automatique remplace les pages précédemment chargées.

**Correction et réception.** Envoyer le filtre au serveur avec le curseur, distinguer chaque liste par compte et filtre, fusionner les mises à jour par identifiant et maintenir la position. La 51e alerte doit apparaître immédiatement et rester visible après deux cycles de 15 secondes. Si une nouvelle alerte arrive pendant « Tout marquer comme lu », elle reste non lue.

Sources · [client](../../apps/web/src/notifications.ts#L89), [actualisation](../../apps/web/src/main.ts#L1653), [API](../../server/interfaces/http/notifications.ts#L36).

### 3 · L’activité se mélange et la pagination recule

**Reproduit.** Avec six demandes paginées par deux, on lit 6, 5 puis **3, 4, 6, 5**. Un retour en ligne rétablit 6, 5, 4, 3. Le clic suivant redemande la deuxième page, sans afficher 2 et 1. Les indices de départ observés sont 0, 2, 0, 2. La taille réduite de la page sert à reproduire le scénario en six lignes.

Le chargement manuel ajoute les éléments en fin de tableau tandis que le rendu inverse le tableau. La mise à jour de la première page réécrit le curseur de la dernière. Le tableau est aussi utilisé sur l’accueil et dans le chat.

**Correction et réception.** Séparer les identifiants ordonnés de la vue Activité du cache partagé des missions. Fusionner par version, date et identifiant, conserver le curseur le plus ancien. Vérifier 6→1 sans saut ni doublon après reconnexion, arrivée d’une demande plus récente et deux dates identiques. L’accueil continue d’afficher les trois plus récentes.

Sources · [chargement](../../apps/web/src/actions.ts#L492), [actualisation](../../apps/web/src/actions.ts#L127), [affichage](../../apps/web/src/pages.ts#L173), [fusion](../../apps/web/src/conversations.ts#L186).

### 4 · La prochaine mise à jour mérite une qualification complète

**Mesuré sur le serveur de développement.** Partition utilisée à 97 %, environ 690 Mio disponibles au début, 684 Mio pendant les essais. La version gérée occupe environ 401 Mio. Le seuil actuel de 500 millions d’octets laisse passer une nouvelle installation sans tenir compte de la taille décompressée, du cache npm et de la réserve nécessaire aux écritures métier. Les 2,4 Gio du répertoire d’installation comprennent des versions conservées pour revenir en arrière. Ce volume n’est pas intégralement récupérable.

**Défaut de préparation reproduit séparément.** J’avais installé le premier binaire hors du service avant de tester sa bascule. Dans un essai hors réseau avec un petit paquet local et le masque 0077 du service, npm crée les répertoires et le lanceur en mode 0700. Le durcissement actuel retire des droits sans rétablir la traversée. Un futur candidat neuf risque donc d’échouer à la qualification sous le compte moteur. Cette simulation ne prouve pas l’échec d’une future version officielle. La version déjà installée a des permissions correctes.

**Autre limite de mon réglage quotidien.** Le délai de 24 h part du dernier contrôle réussi. Une erreur du registre laisse ce contrôle échu, donc une nouvelle interrogation est possible au prochain passage du minuteur, environ une minute plus tard. Même à jour, le service lance le contrôle de version local, réécrit son état et exécute la procédure de fin de service. Un contrôle de santé exige aussi le nom exact de GPT‑6.3 Astra à chaque future mise à jour.

**Correction et réception.** Séparer heure de tentative, dernier succès et activation en attente. Après erreur du registre, respecter 24 h entre recherches automatiques. Ne réveiller la reprise fréquente que si une version attend effectivement. Réserver l’espace avant téléchargement, maintenir une marge après installation et rendre lisible au compte moteur uniquement le paquet public validé. Garder journaux et identifiants privés. Tester en environnement isolé depuis un préfixe vide sous l’unité réelle, avec disque presque plein, registre en panne, moteur occupé, perte de verrou et retour arrière. Vérifier les modèles réellement utilisés avec une alerte explicite en cas de retrait fournisseur.

Sources · [unité](../../deploy/systemd/nora-codex-update.service.in#L12), [droits](../../scripts/codex-update.mjs#L345), [cadence](../../scripts/codex-update.mjs#L475), [préparation](../../scripts/codex-update.mjs#L583), [santé](../../scripts/codex-update.mjs#L320).

## 2. Rapidité et coût de fonctionnement

### Chat ouvert, équipe en attente

Sur un fil synthétique à 320 × 568, une mission parente en file attendait les contributions. Une fois le chargement passé et sans modification de l’état, **30 réponses API en 12,124 secondes**. Les six cycles ont chacun relu la liste générale des missions, le fil courant, ses plans, la délégation et les événements. Tous ont répondu 200. Cela mesure les lectures de l’application, pas les requêtes envoyées au modèle, la consommation de tokens ou la latence en production.

Commencer par un contrôle de changements par révision pour le fil visible. Conserver un curseur pour les événements et recharger le plan ou l’équipe à réception de leur nouvelle version. Espacer les vérifications quand personne ne produit de texte, puis retrouver une cadence rapide dès l’activité ou au retour de l’application. Un flux serveur avec reprise par séquence pourra être évalué ensuite. Le client suspend déjà une partie des lectures en arrière-plan.

**Cible proposée.** Au plus six requêtes sur les mêmes 12 secondes sans changement, affichage d’une nouvelle réponse en deux secondes environ au premier plan, et rattrapage complet après une coupure. Mesurer aussi les octets et le temps de rendu sur un téléphone réel.

Le traitement fait deux sérialisations de l’état pour détecter les changements, trie les missions fusionnées et reconstruit le balisage de l’historique chargé. La mise à jour ciblée des nœuds DOM préserve déjà une partie du focus et du défilement. Comparer les révisions d’abord, réutiliser le rendu des réponses terminées et borner le cache des fils inactifs. Mesurer les cas 10, 100 et 1 000 messages avant de décider d’une virtualisation.

Sources · [boucle](../../apps/web/src/main.ts#L1489), [lectures](../../apps/web/src/actions.ts#L104), [progression](../../apps/web/src/conversations.ts#L413), [équipe](../../apps/web/src/conversation-work.ts#L42), [rendu](../../apps/web/src/pages.ts#L72).

### Premier affichage

Sur le même scénario, 13 réponses API au démarrage et 99 réponses hors API, document inclus. Les tailles ci-dessous sont celles des fichiers compilés lus sur disque. Elles ne représentent ni les octets transférés après compression ni une durée de démarrage.

| Ressources | Nombre | Octets bruts |
|---|---:|---:|
| JavaScript | 88 | 931 046 |
| Feuilles de style | 4 | 147 148 |
| Polices | 3 | 208 024 |
| Images WebP | 2 | 244 592 |
| Catalogue | 1 | 3 749 |

Une conversation charge déjà les modules Wallets, Webhooks, automatisations, édition de skills et configuration MCP. Le fichier public `main.js` servi en HTTPS correspond au build mesuré. Sa réponse porte `Cache-Control: no-store` malgré son URL versionnée.

**Proposition.** Différer les écrans secondaires comme le lecteur PDF l’est déjà. Viser moins de 50 scripts au démarrage et une réduction d’au moins 30 % du JavaScript brut sur le même scénario. Mesurer ensuite les démarrages à froid et à chaud. Servir les ressources publiques par adresse liée au contenu et conserver la version précédente pour les onglets ouverts avant de prolonger leur cache. Ne jamais mettre en cache les réponses privées, pièces, identifiants ou données de profil. Garder la page d’entrée revalidée.

Sources · [imports](../../apps/web/src/main.ts#L1), [versions](../../apps/web/version-assets.mjs#L8), [chargement PDF](../../apps/web/src/chat-media.ts#L392).

### Coûts qui montent avec l’historique

Ces observations viennent du code. Leur impact exact reste à chronométrer.

| Chemin | Travail actuel | Amélioration et preuve à rechercher |
|---|---|---|
| [Contexte](../../server/modules/storage/postgres/conversation-context.ts#L41) | Chaque page de dix recalcule le total. La recherche inspecte les contenus et l’import JSON. | Séparer la pagination récente de la recherche. Calculer le total une seule fois par restauration. Comparer les plans SQL sur 100 et 10 000 échanges, mêmes références et mêmes règles de profil. |
| [Pièces jointes](../../server/modules/storage/attachments.ts#L324) | Chaque nouveau fichier entraîne une lecture des métadonnées des fichiers du dossier de travail, jusqu’à 2 000. | Compteur réservé atomiquement avec réparation par inventaire en cas d’écart. Tester deux transferts simultanés et une coupure avant validation. |
| [Administration locale](../../packages/admin-core/src/administration.ts#L253) | Chaque écriture parcourt les reçus du dossier, y compris les opérations terminées. | Index durable des opérations non résolues, reconstructible après panne. Conserver les preuves, le contrôle de version et l’interdiction d’écrire quand l’effet demeure inconnu. |
| [Conversations](../../apps/web/src/pages.ts#L189) | Le filtre retrouve chaque élément par recherche dans la liste d’où il provient. | Filtrer directement les objets avant de les convertir en identifiants. Tester sur une liste paginée et les trois modes d’archives. |

## 3. Design et parcours

**Conserver** les couleurs, la présence de Nora, les contributions des spécialistes dans la bulle, la séparation entre modèle du fil et modèle par défaut, le brouillon par conversation et la fiche de suivi versionnée. La hiérarchie des informations est le premier levier visuel.

| Écran observé | Changement proposé | Critère de réception |
|---|---|---|
| [Chat 320 × 568](nora-2026-12-13/mobile.png) et [hauteur 500](nora-2026-12-13/clavier.png) | Le haut occupe environ 196 px et le composeur commence à 368 px sur le second écran. Il reste environ 172 px entre les deux, avant le bandeau qui recouvre le texte. Replier les métriques ordinaires pendant la saisie, garder un blocage visible, intégrer la confirmation dans le composeur. | La dernière réponse et le brouillon restent lisibles avec clavier, zoom texte et titre long. Vérifier sur appareils physiques. |
| [Accueil](nora-2026-12-13/accueil.png) | Donner le titre du fil à « Reprendre », afficher en priorité les décisions et demandes à vérifier, puis les résultats disponibles. Conserver un accès direct à une nouvelle demande. | Depuis un lancement à froid, atteindre le bon blocage en deux gestes, même si sa mission est ancienne. Utiliser un décompte global fiable. |
| [Projet](nora-2026-12-13/projet.png) et [suivi](nora-2026-12-13/suivi.png) | Regrouper prochaine action, obstacle actuel et dernière contribution en tête. Dans une tâche bloquée, montrer ce qui manque et ouvrir le bon fil avec un brouillon modifiable. | Un même blocage est identifiable depuis l’accueil, le projet et la conversation. Le clic n’envoie rien. |
| [Bureau](nora-2026-12-13/bureau.png) | Utiliser le panneau droit pour le plan en cours, les livrables et les décisions. Replier les informations de moteur stables. | Suivre un chantier sans ouvrir un dialogue ni perdre sa position de lecture. |
| [MCP 320 px](nora-2026-12-13/mcp.png) | « Connecté · 0/3 outils » n’explique pas la cause. Montrer « Connexion prête · aucun outil autorisé » quand la politique le confirme. Écarter le bouton flottant du chevron des cartes. | Distinguer connexion, droits, mode du fil et disponibilité du serveur. Le dernier contrôle reste atteignable. |
| [Tableau dans le chat](nora-2026-12-13/tableau.png) | Des mots se cassent au milieu des colonnes. Proposer le format fiche dès que le contenu devient illisible, avec retour au tableau et copie structurée. | Comparer des titres longs à 320 et 390 px, en texte agrandi. |
| [Saisie privée](nora-2026-12-13/prive.png) | Indiquer avant envoi où reste la donnée, pendant combien de temps et dans quel périmètre elle peut resservir. | Le choix de conservation modifie immédiatement l’explication, sans afficher de valeur dans la conversation. |

À tester également au clavier et avec lecteur d’écran. Le titre complet du fil doit être consultable au toucher. Donner une zone tactile généreuse aux boutons de 36 px de large du composeur. Ne pas multiplier les confirmations fugitives quand un dialogue affiche déjà l’erreur. La hauteur réduite des captures simule le manque de place, sans reproduire exactement un clavier iOS ou Android.

## 4. Fonctionnalités à ajouter, par ordre de valeur

1. **À traiter aujourd’hui.** Une seule liste pour les questions en attente, les actions à vérifier, les échecs et les résultats prêts. Regrouper les alertes sur un même événement. Chaque ligne mène à la source et précise l’action attendue. Un élément simplement lu reste à traiter tant que le problème est ouvert.
2. **Recherche dans toutes les conversations autorisées.** Recherche par contenu, titre, projet, période, fichier et statut. La recherche de demandes actuellement chargées et la recherche d’archive du modèle ne couvrent pas ce parcours. Ouvrir directement le message, revenir aux résultats en gardant la position. Distinguer archives, corbeille et historique importé.
3. **Livrables du projet.** À partir des références de fichiers déjà présentes, proposer une liste des documents, versions et liens produits, avec origine, aperçu et dernière modification. Signaler un fichier déplacé ou expiré. Ne jamais présenter un fichier prévu comme livré.
4. **Suivi cohérent entre conversations.** Le résumé du chat choisit le premier plan actif parmi les 20 plus récemment créés. Le moteur peut choisir un plan lié à la mission ou le dernier plan actif modifié. Un ancien plan réactivé peut donc devenir invisible dans le résumé. Faire retourner au serveur la sélection courante avec son motif. Afficher les autres chantiers en cours, même au-delà de la première page. Tester un projet à 21 plans dont le premier vient d’être débloqué. [Client](../../apps/web/src/durable-work.ts#L86) · [Serveur](../../server/modules/storage/postgres/work-plan.ts#L40)
5. **État des outils dans ce fil.** Depuis une demande, montrer les capacités réellement utilisables, les restrictions du modèle ou du mode d’exécution, la dernière vérification et le moyen de rétablir un accès. Un seul point d’entrée pour Jérôme, Nora coordonne l’équipe. [Inventaire](../../apps/web/src/tools.ts#L111)
6. **Automatisations prévisibles.** Afficher les trois prochains déclenchements dans le fuseau choisi et expliquer les occurrences sautées, différées ou à vérifier. Les 50 tâches autorisées incluent les archives et l’historique affiché s’arrête aux 50 dernières occurrences. Prévenir avant saturation, distinguer la limite actives/archives et paginer l’historique. [Stockage](../../server/modules/storage/postgres/automations.ts#L27)
7. **Diagnostic et espace disponible.** Dans Système, montrer dernière mise à jour réussie, raison d’un éventuel report, santé des services, place disponible et date de la dernière restauration testée. Sur les wallets, rapprocher la date des cours du total déjà marqué partiel. Pour la mémoire, conserver la provenance et relier une correction aux fils qui l’utilisent quand cette donnée existe.

## 5. Code, maintenance et méthode de livraison

- **Extraire par comportement.** Le point d’entrée web compte 1 682 lignes et la passerelle navigateur 1 484. Commencer par le suivi d’envoi, puis les listes paginées, les actualisations et les interactions des dialogues. Côté serveur, extraire les routes par domaine en conservant au même endroit les contrôles d’origine, de compte et de session. Conserver les frontières entre moteur, domaine, stockage et HTTP.
- **Rendre les réponses robustes.** Le client générique suppose que le JSON a le type demandé. Un succès avec une réponse de plans vide au mauvais format a empêché l’ouverture des pièces jointes en test. Valider à l’entrée les contrats critiques, garder la dernière donnée correcte et isoler la panne au panneau concerné. Sur les lectures, borner l’attente et annuler ce qui devient obsolète. Une écriture interrompue garde son reçu et son état incertain.
- **Éviter les installations divergentes.** L’installateur [épingle 0.167.0](../../deploy/ubuntu/prerequisites.sh#L22), alors que l’hôte a reçu 0.177.4 par maintenance séparée. L’intégration des trois MCP d’administration au bootstrap reste à traiter. Les instructions et [l’état d’architecture](../architecture/ETAT-IMPLEMENTATION.md#L28) décrivent encore les anciens aperçus. Documenter séparément installation neuve, déploiement actif et modules historiques. Qualifier un nouveau bootstrap sur un hôte vierge temporaire avant de promettre la parité.
- **Rendre les tests courants représentatifs.** Les scripts npm ordinaires ne jouent pas toute la navigation. Ajouter une commande locale de parcours critiques avec fixtures de contrats partagées, navigateur explicitement identifié et diagnostic de page sur expiration. Couvrir les trois reproductions, puis changement de modèle, pièces jointes, reprise et délégation. Garder les tests hors GitHub Actions.

### Ordre de réalisation

| Lot | Contenu | Condition de sortie |
|---|---|---|
| A · Fiabilité | Capacité disque et futur moteur en parallèle des corrections envoi, alertes et activité | Candidat neuf qualifié sans interruption, aucun doublon et trois reproductions passées en régression |
| B · Fluidité | Révisions du chat, pagination et chargement différé, gestion du clavier | Mesures avant/après sur le même scénario, pas de régression de brouillon, de focus ou de lecture |
| C · Pilotage | Accueil, plan courant partagé et livrables | Retrouver un blocage ancien et un résultat depuis l’accueil, sans nouvelle demande au modèle |
| D · Extension | Recherche globale, diagnostic des droits, automatisations, parité d’installation | Reprises multi-profils et installation neuve qualifiées, tests physiques de voix et notifications suivis à part |

## 6. Périmètre et preuves

Auto-revue du dépôt `ff85b93`, build web `b47ed8092f79135e0ea6`, le 13 décembre 2026. Inventaire des 44 entrées du catalogue, dont des variantes et des chemins de compatibilité. Lecture ciblée des points d’entrée, des parcours, du stockage, du moteur, des modules locaux et du déploiement. Ce périmètre ne signifie pas une inspection ligne par ligne ni un essai exhaustif des 44 entrées. Le portail MCP externe et l’ancienne Nora ne sont pas inclus dans le diagnostic applicatif.

Essais sur le serveur de développement, dans un répertoire temporaire, avec le build compilé et des données synthétiques. Contrôle séparé de la version JS publique en HTTPS, de l’espace et de la configuration. Aucune modification du produit ou des données métier, aucun appel de génération, envoi externe, paiement, achat ou changement d’infrastructure. Aucune installation neuve lancée. Les tests de performance mesurent un scénario, sans extrapolation de facture ni de débit réseau réel.

**19 scénarios navigateur du dépôt.** Quinze réussites sans adaptation au premier passage, en incluant la suite de reprise lancée à part. Suivi durable, réglages, MCP unifiés, automatisations, récupération de conversation, navigation concurrente, projets, démarrage du profil, saisie privée, wallets, notifications, mémoire, onboarding, rafraîchissement et reprise. Le test séparé de versionnement des ressources passe aussi.

| Scénario complémentaire parmi les 19 | Résultat et interprétation |
|---|---|
| Délégation | Une lecture de plus qu’attendu après retour arrière, 17 au lieu de 16. Rejeu isolé réussi sans modification. Intermittence à instrumenter. |
| Pièces jointes | La fixture renvoie un objet vide pour les plans. Avec la réponse attendue dans la copie temporaire, toute la suite passe. Rendre le rendu tolérant à un contrat incomplet. |
| Parcours général Onde | Ancien libellé « Vérifier les actions » attendu à la place de « Détails de l’interruption ». Le sous-parcours ciblé avec le libellé actuel passe, clôture sans relance comprise. Le rejeu complet a dépassé le délai sur une autre navigation. |
| Chat enrichi | Chromium complet absent de l’hôte. Avec le navigateur allégé, aperçu et téléchargement PDF atteints, ouverture en onglet non validée. À rejouer avec le navigateur prévu. |

**Trois sondes supplémentaires et une mesure réseau.** Conflit persistant, activité après reconnexion, non-lue en deuxième page et fil en attente. Résultats bruts réduits aux données synthétiques dans [mesures.json](nora-2026-12-13/mesures.json). Les onze captures liées montrent des scénarios de test, y compris les textes longs. Les fournisseurs réels, la qualité des synthèses, les notifications physiques, le microphone et l’accessibilité avec technologies d’assistance restent à vérifier séparément.
