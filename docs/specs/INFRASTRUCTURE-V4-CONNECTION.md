> ANNULÉ le 11 décembre 2026 après correction de Jérôme : Nora mobile utilise
> exclusivement son serveur MCP dédié, pas Natio Connect V4. Le raccordement
> ci-dessous était une erreur et a été retiré ; historique conservé pour audit.

# Raccorder Infrastructure V4 à Nora

## État observé et périmètre

Le compte Nora possède les anciens connecteurs Hetzner/OVHcloud sans accès
fournisseur. Infrastructure V4 dispose déjà des deux comptes, revalidés réellement
le 11 décembre 2026. Réutiliser cet accès via https://mcp.natio.re/infrastructure ;
aucune nouvelle session OVH ni copie des secrets fournisseur. L'accès MCP existant
est transmis directement entre processus protégés, sans sortie dans le chat,
arguments shell ou dépôt, puis enregistré par l'API normale de l'app.

## Contrats

Reconnaître le service infrastructure uniquement sur l'origine et le chemin V4
canoniques ; un autre hôte ou chemin reste une connexion tierce. Permettre ce
service dans l'éditeur et les droits spécialistes. Pas de nouveau grant par défaut
sur un compte existant : configurer explicitement le compte concerné et Adam via
les API versionnées, conserver les autres réglages/personnalités/skills. Adapter
les méthodes infrastructure aux contrats V4 et à la découverte des outils ; ne
pas conseiller d'anciens appels. Aucune dépense ni modification DNS/serveur dans
cette qualification. Conserver les anciens credentials et désactiver seulement
les deux anciens connecteurs remplacés après preuve du nouveau.

## Erreurs et réception

Échec d'authentification : ne pas activer les outils ni désactiver l'ancien accès.
Version concurrente : relire avant décision. Requêtes de configuration idempotentes,
aucun secret dans rapports ou erreurs. Vérifier SDK MCP, lectures fournisseurs,
catalogue Nora et capacité du spécialiste ; lecture seule ne voit aucune écriture,
permissions retirées et snapshots restent respectés. Tests types/format/build,
unités et PostgreSQL dédiés ; parcours UI existant et état réel du compte. Tous
fournisseurs s'utilisent sans dépendance au modèle/harness. Une création de serveur
reste soumise au budget de la demande réelle, aucune création de test implicite.
