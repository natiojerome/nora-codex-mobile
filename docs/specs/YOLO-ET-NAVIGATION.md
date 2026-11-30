# Exécution YOLO et cohérence des parcours — 30 novembre 2026

## Périmètre et ordre
Conserver Onde, avatars, voix et son cycle de vie. Ajouter les permissions réelles,
puis réparer les parcours et la géométrie, tester, auto-revoir et déployer.

## Exécution
Trois modes portables : read-only (lecture), workspace-write (écriture du projet),
yolo (actions sans approbation, écriture/réseau dans les droits du moteur).
YOLO n'accorde ni root, ni accès aux credentials du moteur, ni contournement des
protections Ubuntu. Le contrôle est porté par Codex, indépendamment du fournisseur
ChatGPT, OpenAI API ou OpenRouter ; un modèle sans outils reste limité par ses
capacités. Les MCP disponibles gardent leur propre autorisation.

Défaut global côté serveur, conservé entre appareils ; surcharge nullable par
conversation, null signifie hériter du global. Aucune activation implicite :
défaut initial read-only et conversations existantes en héritage. Choix clairement
libellés en overlay ; mode effectif visible dans le bandeau de conversation.
L'envoi en héritage est résolu au serveur, sous transaction, puis figé dans la
mission. Un changement ultérieur ne modifie pas une demande en cours/en attente.
Idempotence avant résolution : une requête rejouée garde son mode initial, même
après changement de préférence. Relance volontaire = mode courant du fil.

Changement de profil natif : nouveau fil Codex avec restauration bornée des
échanges terminés ; pas de reprise avec anciennes permissions. Tous les modes
utilisent approvalPolicy=never. YOLO : profil nommé autorisant fichiers/réseau,
HOME credentials toujours deny, environnement filtré. Qualification native avec
commande autorisée hors cwd, lecture privée refusée et réseau local autorisé,
sans appel modèle ni clé réelle. Ne pas prétendre danger-full-access sans limites.

Une mission YOLO est exclusive à l'installation puisqu'elle peut écrire hors du
projet. Après erreur/coupure, réconciliation requise et aucun replay automatique.
Une demande aux effets inconnus expose « Vérifier les actions » et son journal ;
clôture annulée après vérification explicite, CAS/version et clé idempotente.
Cette clôture ne lance aucune nouvelle exécution.
Les autres modes restent sérialisés par workspace. Les budgets ne changent pas.

## Navigation et audit visuel
Chaque vue secondaire possède un retour visible dans le bloc d'en-tête : origine
interne à l'application si connue, parent explicite en accès direct/rechargement.
Bibliothèque Prompts depuis un fil → retour au même fil et au brouillon ; éditeur
→ bibliothèque ; personnalité/skills/modèle/options idem selon contexte. Ne pas
sortir vers une page externe ni créer un nouveau fil à la fermeture.
Fermeture d'overlay et retour navigateur conservent le contexte et le brouillon.

Conserver les tokens Onde : Space 14 px, papier #f2f7f6, encre #173b40,
accent #087f79, ligne #dce8e4. En-tête compact fixe, filtre fixe et contenu
scrollable ; grilles de formulaires et actions alignées, 12/16 px d'espacement,
texte long repliable, contrôles au moins 40/44 px, footer d'overlay visible.
Dans les vues de réglages et de bibliothèque, accès voix/écriture compact en bas ;
le brouillon global est conservé et le composeur complet reste au QG et dans les
projets/conversations. Changer de page revient en haut ; polling ne saute pas
le scroll d’une même vue.
Éviter les règles globales qui ajoutent une marge à chaque bouton ou paragraphe
d'un même rang. Parcourir les routes du manifeste, les états remplis, vides,
chargement et overlays, à 320/390/768/1440 px. Examiner les captures utiles.

## Réception
Tests domaine/HTTP et PostgreSQL isolé : héritage/surcharge, compteurs/idempotence,
permissions par fournisseur, isolation des fils, concurrence YOLO, reprise après
erreur. Tests navigateur : réglages et modèle séparés, navigation interne,
retour direct/rechargé, overlay, Escape, petits écrans et texte long. Vérification
HTTPS après migration additive sauvegardée, pas de changement de préférence réelle
pour qualifier, aucune demande utilisateur lancée par les tests.

## Contrats livrés et résultat
GET/PATCH /v1/execution (proxy /ui/execution) : defaultPolicy et availablePolicies.
PATCH /v1/sessions/:id : policy nullable ; GET renvoie la surcharge.
POST mission sans policy = résolution héritée, policy explicite = snapshot demandé
par client opérateur. La permission de l’installation est vérifiée dans les deux
cas. Profils natifs expérimentaux : capability experimentalApi activée.
Clôture web : expectedVersion + effectsVerified:true + Idempotency-Key ; outcome
fixé à cancelled, jamais de résultat inventé ou de nouveau tour.

Déploiement et qualification réussis : 64 backend, 18 PostgreSQL isolé, 14 suites UI,
contrôles natifs, 36 routes HTTPS en quatre formats (nouveau fil qualifié en fixture).
Preuves et captures : qualification/ui/execution-navigation/summary.json.
