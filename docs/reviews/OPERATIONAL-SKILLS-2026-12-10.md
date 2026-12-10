# Skills détaillés — auto-revue du 10 décembre 2026

## Livraison

Les dix méthodes existantes sont réécrites autour d’entrées, étapes, contrôles,
reprise et résultat. Quatre nouveaux skills de facturation s’ajoutent :

| Skill | Usage et limite |
| --- | --- |
| ops-comptabilite | Cadre commun : compte, environnement, montants, autorisation et reprise |
| ops-devis | Brouillon, émission et décision client ; aucune acceptation inventée |
| ops-facture | Facture directe ou conversion d’un devis accepté, contrôle et PDF |
| ops-avoir | Avoir complet lié à une facture émise ; avoir partiel non simulé |
| ops-echeancier | Récurrence mensuelle, périodes et variables ; pas de prélèvement |

Alma reçoit ces cinq skills par défaut. Les anciens noms sont conservés : une
sélection personnalisée limitée à ops-comptabilite garde ce choix et son accès au
guide métier. Aucun nouvel agent, service ou droit de spécialiste ajouté.

Les procédures techniques détaillent la construction et la qualification d’un
changement. Messagerie couvre boîte/fil/identité, brouillon sans signature doublée,
envoi et réconciliation. Infrastructure distingue cible, plafond, ressource et
reçu fournisseur. Les informations inconnues et les fonctions absentes ne sont
pas inventées. Les contrats restent lus dynamiquement, pas recopiés intégralement.

## Langue et charge de contexte

Français conservé pour la relecture et la cohérence avec les demandes de Jérôme ;
noms de champs et d’outils dans leur orthographe native. Aucun gain comparatif de
l’anglais n’a été mesuré. OpenAI accepte les prompts multilingues tout en indiquant
une optimisation anglaise et en conseillant une langue cohérente
([documentation](https://help.openai.com/en/articles/6742369-how-can-i-use-the-openai-api-with-text-in-different-languages)).
Le choix doit être évalué avec les modèles retenus ; les recommandations de skills
prévoient aussi une qualification par modèle
([Anthropic](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)).

Les corps des seuls skills sélectionnés restent assemblés avec le profil du
spécialiste. Les quatre procédures ne créent pas quatre agents ni quatre outils.
Ce lot conserve le mécanisme de chargement existant ; il n’ajoute pas de lecteur
conditionnel de références. Les mesures d’assemblage sont des caractères,
pas une estimation du contexte total ou des tokens d’un modèle.

## Contrats vérifiés et catalogue réconcilié

Lecture des guides et schémas locaux Billing, Mail et fournisseurs, puis contrôle
sur le broker du compte réel. Ce dernier a révélé un catalogue Billing périmé :
52 anciens contrats en cache, alors que le serveur annonce 49 contrats actuels.
Les guides lus à distance étaient déjà ceux de la version actuelle.

Un tools/list frais, sans action métier, confirme la fiche company à la place des
anciens issuer, la relance PDF via pdf_request/retryFailed et le retrait des alias
pdf_retry/catalog_line. Les procédures écrites correspondent à cette version.

Catalogue Billing rafraîchi via l’API de l’app. Les capacités déjà autorisées ont
été réconciliées sur les nouveaux contrats : issuer_get/save deviennent
company_get/save, et les fonctions conservées gardent leur accès de lecture ou
d’écriture. Une lecture ne devient pas une écriture. Les 49 outils actuels sont
sélectionnés, conformément à l’autorisation antérieure de tout Billing.

Avant cette mise à jour, sauvegarde chiffrée de la configuration MCP. Comparaison
après : credentials, authVersion, nom, URL, activation et portée projet inchangés ;
les treize autres connexions sont strictement identiques, dont WhatsApp. Le
rapprochement est une modification de configuration, pas une écriture comptable.
Les vingt noms Billing cités par les procédures existent maintenant dans le
catalogue effectif du compte. Aucun document, paiement ou e-mail créé.
La resynchronisation est ponctuelle ; aucun mécanisme de rafraîchissement
périodique supplémentaire n’est livré ici.

## Qualification

- Quatorze SKILL.md valides et catalogue généré reproductible ; dix agents.
- Identités et périmètres MCP des spécialistes inchangés. Chaque corps sélectionné
  est assemblé une fois ; ancienne sélection explicite préservée.
- Types, 790 frontières, formatage et build passent. Suite : 164 tests réussis,
  un SQL optionnel ignoré. Pas de nouvelle suite PostgreSQL : aucun changement
  de stockage, file, schéma ou contrat API ; définitions et sélection par défaut.
- Parcours existants d’édition Agents qualifiés sur fixtures.
- Compte réel : quatorze contenus et copies comparés intégralement ; cinq skills
  visibles chez Alma. Facture et profil inspectés à 320/390/768/1440 px, sans
  débordement horizontal ni erreur JavaScript. Captures relues.
- API/worker publiés dans operational-skills-20261210, sous verrou d’admission
  file/voix et sans mission active/en attente. Anciennes releases conservées ;
  aucune migration de données. Le web et le broker natif restent sur leur release.

Aucun appel de modèle réel. Ces contrôles établissent validité, cohérence des
contrats, sélection et affichage ; ils ne prouvent pas qu’un modèle réussira tous
les scénarios métier. Un comparatif français/anglais n’a pas été réalisé.

[Assemblage](../qualification/operational-skills/assembly.json),
[contrats réellement accessibles](../qualification/operational-skills/live-contracts.json),
[préservation des connexions](../qualification/operational-skills/catalogue-preservation.json),
[lecture et copie réelles](../qualification/operational-skills/live-browser.json).
