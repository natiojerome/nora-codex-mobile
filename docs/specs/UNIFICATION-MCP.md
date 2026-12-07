# Unification des connexions MCP

## Contrat et réception
Les quatre services du compte et les ajouts distants partagent catalogue, contrôles réseau, session SDK et exécution. Le compte conserve la responsabilité d’obtenir/renouveler ses clés ; le registre référence ces credentials sans les recopier. Aucun changement de compte, perte de données ou autorisation supplémentaire implicite.

Entrées gérées Projets/Conversations/Mémoire/Coffre stables par profil ; même overlay de choix des outils et portée ; suspension uniquement pour les services facultatifs, même courtier modèle et journal sans rejeu. Gestion de la clé par le compte existant ; pas de suppression/rotation arbitraire de l’entrée gérée. Anciennes lectures Projets/Mémoire importées une fois lors de la découverte, liées aux empreintes ; aucun autre outil autorisé par défaut. Rotation/déconnexion invalide les grants et versions.

L’accès applicatif (projets, mémoire, sauvegarde) passe aussi par le gestionnaire commun, avec liste fermée de méthodes et erreurs DATA_* existantes. Il ne dépend pas des grants modèle/projets : retirer un outil à Nora ne casse pas la sauvegarde. Suspendre/déconnecter un service facultatif bloque aussi ses accès applicatifs ; les files et reçus existants sont conservés sans rejeu aveugle.

Les workers utilisent le courtier authentifié par profil pour les accès applicatifs et modèle. Fin des wrappers directs contournant la sélection. Sous-agents sans outils MCP ; automatisations limitées aux quatre lectures historiques expressément sélectionnées. Les serveurs supplémentaires restent exclus des automatisations dans ce lot.

## Compatibilité et sûreté
Migration bornée et idempotente sur les connexions existantes ; marqueur privé, aucune duplication de clé. Catalogue actualisé après changement de credential, grants retirés si schéma différent. Autorisations revérifiées juste avant l’envoi, pas seulement au démarrage de la mission. Les contrôles internes ne sont jamais accessibles à un cookie navigateur.

Les anciennes routes policy restent des adaptateurs de compatibilité vers les quatre lectures du registre ; une écriture explicite après migration ne peut pas rétablir les anciens droits. Les données de l’outil restent non fiables et les annotations indicatives.

## UI
Tous les serveurs utilisent les mêmes cartes et le bouton Gérer ouvrant le même overlay. Les trois services essentiels portent le statut Obligatoire ; voir MCP-CORE-ET-INTERFACE.md. Aucun doublon dans /outils. Source Compte Nora ou Serveur ajouté visible. Configuration de clé du compte non éditable dans l’overlay général. Permissions/portée/suspension et erreurs suivent les mêmes composants ; noms/URL gérés par le compte. Onde et géométrie conservés.

## Validation
SDK réel sur fixture : migration des anciens opt-ins, absence de nouveau droit, rotation/déconnexion/reconnexion, CAS/scope/mode, appels applicatifs indépendants des grants mais suspension effective, annulation et refus après changement en vol. Test HTTP interne + worker/broker, UI petit écran et listes réelles, inventaire sans doublon. Types/format/build/backend, PostgreSQL isolé, suites UI pertinentes et régressions, auto-revue. Sauvegarde privée avant migration live, déploiement, lecture HTTPS réelle et appels synthétiques nettoyés ; aucune mutation des données réelles ni génération LLM. Documentation et GitHub.
