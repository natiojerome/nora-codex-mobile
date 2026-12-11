# Auto-revue — projets réels OpenAI et OpenRouter

Demande du 11 décembre 2026 : deux conversations persistantes réalisant un petit
projet et utilisant les spécialistes. Cette revue est une auto-revue du diff et
des preuves d'exécution ; aucun évaluateur indépendant n'est intervenu.

## Résultat et périmètre

Deux projets dédiés et deux conversations du compte réel ont été créés dans
l'application. Contrat commun : CLI Node de tâches sans dépendance, add/list/done/
remove, JSON persistant, entrées invalides refusées, README français et tests.
OpenAI utilise l'abonnement ChatGPT/Codex connecté, pas une clé API OpenAI séparée.

- OpenAI : GPT-6.1-sol, spécialistes Milo et Léa ; adaptation ciblée des tests
  confiée ensuite à Léa. Huit tests réussis, résultat visible dans la conversation,
  relance indépendante sous le même sandbox réussie.
- OpenRouter : essais gratuits conservés (délais et limitation de débit), Haiku
  refusé avant génération pour crédit insuffisant lors de la réservation maximale.
  Gemini 2.5 Flash Lite a délégué à Léa et Milo ; Léa a effectué des commandes
  locales puis reçu HTTP402 « available credits / in-flight requests ». Parent
  et enfants arrêtés, effets locaux examinés, historique/fichiers conservés. Le
  plafond de clé existant est inchangé ; usage journalier observé : 0,01329747 USD
  (environ 1,3 centime). Cet essai reste non validé, aucune recharge effectuée.
  Puis, sur demande de Jérôme, reprise exclusivement gratuite avec
  meta/muse-ember-1.1:free : Léa et Milo réussissent, Nora termine la synthèse,
  sept tests passent lors de la relance indépendante sous le même sandbox.
  Usage journalier avant/après identique (0,01329747 USD), soit aucun supplément
  facturé pour cette reprise. Le projet OpenRouter est maintenant validé pour
  ce scénario.

Ces parcours ont nécessité diagnostics, corrections et reprises : ce sont des
qualifications fonctionnelles, pas un comparatif contrôlé des performances ou
un certificat de compatibilité universelle. Aucun workflow comptable, fournisseur
cloud, mail ou autre effet externe métier n'a été testé.

## Défauts corrigés et examen du diff

1. Préparation des projets du compte historique : transmettre l'UID moteur comme
   pour les comptes provisionnés. Le marqueur d'identité reste protégé par root ;
   répertoire et AGENTS deviennent inscriptibles par le moteur. Préparation
   officielle rejouée uniquement sur les deux nouveaux contextes, AGENTS préservé.
2. Délégation acceptée : le runtime répond à l'outil puis interrompt le tour,
   attend les commandes natives déjà démarrées et rend la main au worker. Les
   enfants utilisent le plan durable existant. Un lot refusé laisse le modèle
   corriger sa demande ; les outils dynamiques tardifs sont refusés. Une perte
   de transport sans accusé n'est jamais transformée en réussite. Le marqueur
   interne de relais ne devient pas une réponse finale utilisateur.
3. Tests Node dans le sandbox : EPERM reproduit avec tubes stdio malgré status0.
   Captures via fichiers ordinaires du workspace et runner sans isolation de
   processus Node. AppArmor/seccomp, réseau interdit et home privé restent
   inchangés. Le canari privé est toujours illisible. Les tests générés vérifient
   result.error ; aucun échec n'est masqué sur le seul code de sortie.

Aucune abstraction fournisseur métier ajoutée au core, aucune migration SQL,
aucun secret dans le diff, aucun élargissement de droits ou CI GitHub. Le point
handoff est un contrôle applicatif interne absent du schéma présenté au modèle.

## Contrôles

Sur nora-dev : npm run check (791 frontières), npm run format:check, npm run build
(44 routes), npm test : 175 tests, 174 réussis et 1 SQL optionnel ignoré. Tests
PostgreSQL dédiés : 35 réussis, conteneur temporaire supprimé. Aucune base existante
utilisée pour ces contrôles. Sept cas RPC couvrent acceptation/refus, appel précoce,
commandes natives en cours/tardives, délai de persistance et perte d'accusé.

Qualifications natives sans appel modèle : deux UID, ancienne propriété reproduite,
préparation idempotente et thread/start réel ; capture stdio et home canari sous le
profil nora_workspace. Les nouveaux fichiers de qualification n'utilisent ni clé
ni home utilisateur. Le validateur des projets utilise command/exec, sans générer
une nouvelle réponse LLM ni exécuter le code projet hors sandbox.

Déploiement : broker moteur project-owner-20261211, worker provider-handoff-20261211-r3.
Admission verrouillée pendant les bascules, générations actives drainées, missions
queued conservées et anciennes releases disponibles. Pas de changement API/web,
de contrat SQL, de budget fournisseur, de défaut global de modèle ou de WhatsApp.

## Limites et suite essentielle

Les trois premières variantes gratuites essayées ont échoué dans ce scénario.
La reprise Muse Ember gratuite le termine ; un succès ne qualifie pas tous les
modèles ni leur disponibilité future. Le plafond de clé et le crédit du compte
OpenRouter doivent être distingués ; l'API peut refuser une réservation maximale avant toute génération.
La classification conservatrice des erreurs workspace-write peut encore exiger
une réconciliation même si l'échec arrive avant un effet : ne pas la contourner.
Les reprises après envoi incertain et les essais physiques push/micro restent
à qualifier séparément. Ne pas surinterpréter un petit projet de développement
comme une validation de tous les agents et de toutes leurs méthodes métier.

## Accès aux résultats

- [Conversation OpenAI](https://dev.natio.re/conversations/dacfdb3f-ff19-444f-97d8-b8743ee081aa)
- [Conversation OpenRouter](https://dev.natio.re/conversations/2303e5c9-dac0-4119-afb3-692b0e7ea271)
- [Tests du projet OpenAI](../qualification/provider-e2e/validation-openai.json)
- [Préparation native](../../qualification/native/project-workspaces.json)
- [Compatibilité Node et canari](../../qualification/native/node-subprocesses.json)

Les fiches des deux projets indiquent leur résultat réel et leur prochaine action.
Les conversations et les fichiers restent dans l'app ; aucun résultat LLM n'a été
fabriqué pour remplacer un essai bloqué. Les captures 390/1440 px montrent le
résultat rempli côté OpenAI ; le fil OpenRouter conserve les essais interrompus.

Session navigateur technique déconnectée (HTTP200), navigateur fermé et ses deux
fichiers d'état supprimés ; sessions personnelles non touchées. Services API/web/
worker/broker actifs après publication. Relecture géométrique des captures mobile
et desktop ; aucun débordement horizontal constaté sur les fils remplis à390px.

## Reprise gratuite — preuves finales

[Relance indépendante OpenRouter](../qualification/provider-e2e/validation-openrouter-free.json) :
sept tests, zéro échec, réseau toujours interdit, aucun appel LLM du validateur.
Captures openrouter-free-390.png et openrouter-free-1440.png : résultat final
visible après rechargement, même conversation et projet. Variantes gratuites
vérifiées dans le [catalogue fournisseur](https://openrouter.ai/api/v1/models) ;
les [règles de gratuité](https://openrouter.ai/docs/guides/routing/model-variants/free)
distinguent les variantes gratuites d'un repli vers une variante payante.
Aucun repli configuré pour cet essai. Définition du modèle sur ce seul fil,
défaut global et autres conversations préservés. Aucun nouveau code applicatif
n'a été modifié pendant cette reprise, uniquement qualifications et documentation.
