# Connexions communes et noyau requis — 7 décembre 2026

Auto-revue du diff et des parcours ; aucune revue indépendante revendiquée.

La politique des services requis se trouve dans un contrat sans dépendance :
Projets, Mémoire, Conversations. Le backend expose ce statut aux vues et refuse
suspension, suppression et déconnexion de credential. Le Coffre et les ajouts
restent facultatifs. Les routes de compatibilité sont également protégées.

Une ancienne suspension est réactivée à la synchronisation du registre, sans
rotation de credential ni modification des grants. Un ancien accès manquant est
signalé ; une connexion explicite au compte répare uniquement les clés essentielles
manquantes. La déconnexion facultative demeure conservée. L'authentification de
session et le changement de profil restent indépendants.

Le catalogue utilise un seul composant de carte pour toutes les connexions et le
même overlay. Les clés des services du compte restent administrées par le compte ;
les clés des ajouts restent administrées dans le registre. Cette différence de
propriété ne crée pas de deuxième transport ni de deuxième permission modèle.
Les écrans métier propres aux services ne sont pas supprimés.

Points vérifiés : valeur `required` déterminée côté serveur, absence de nouveau
droit modèle, garde API indépendante du contrôle désactivé dans l'interface,
conservation des credentials et grants pendant la réparation d'une suspension,
rotation invalide les anciens grants, profils A/B/A, annulation et erreur de mot
de passe sans perte d'accès. Les fixtures d'inventaire historique affichent une
erreur explicite si le backend commun n'est pas disponible ; les nouveaux parcours
utilisent le véritable courtier et une fixture SDK MCP.

Captures inspectées en 320 et 390 px ; géométrie vérifiée aussi en 768 et 1440 px.
La liste et l'overlay défilent dans leurs zones existantes ; aucune nouvelle page
ou formulaire caché ajouté. Résultats précis dans docs/QUALIFICATION.md.

Limite : une panne d'un service essentiel peut encore empêcher l'opération qui en
dépend ; le badge obligatoire garantit la configuration, pas la disponibilité du
serveur externe. Aucune automatisation, permission LLM ou connexion métier de
facturation n'est activée par ce changement.
