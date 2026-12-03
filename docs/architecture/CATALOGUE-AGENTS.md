# Catalogue des agents

Les instructions portables par défaut vivent dans teams/development/agents/*/AGENTS.md. Le manifeste relie identités, portraits et skills. Le générateur produit le catalogue typé ; --check détecte la dérive. profile/instructions.md décrit la coordination, distincte du spécialiste.

server/contracts/team.ts définit les contrats sans transport. Le compilateur server/core/agent-profile.ts produit du Markdown standard. dev-team-settings.ts résout les défauts et les surcharges avant inventaire ou planification. Les instructions et le portrait sont copiés dans la mission ; l’historique ne dépend pas du catalogue courant.

Les personnalisations par compte restent dans dev_team_settings JSONB. La migration 020 ajoute dev_team_operations avec reçus UUID, empreinte du contenu, version et RLS. POST /v1/team/operations et GET /v1/team/operations/:id passent par les routes UI fixes ; l’ancien PATCH est maintenu. Une transaction verrouille le compte, recherche d’abord un reçu puis vérifie la version. Une répétition identique renvoie son reçu même après d’autres changements.

Les opérations créent, modifient, retirent et restaurent. Identifiants personnalisés a-UUID stables ; 32 actifs, 64 créations conservées, 12 skills maximum ; contenu total validé à 16 000 caractères, personnalité 5 000 et chaque section de guide 1 800. La suppression conserve un tombstone et ne retire aucun fichier ni mission.

L’éditeur en overlay sépare Profil, Mission, Style et Exécution. Le brouillon et l’opération inconnue restent distincts ; après conflit, l’utilisateur peut relire le profil actuel avant de reprendre son brouillon. Export AGENTS.md sans secrets ni paramètres de droits. Il ne constitue pas un enregistrement automatique de sous-agent natif. Modèles, permissions héritées, disponibilité et contenu du rôle sont séparés.

Les six choix de coordination validés sont décrits dans apps/web/assets/README.md : quatre IDs opaques conservés et deux ajouts drone/visiere. Les classes assistant restent distinctes des spécialistes homonymes. La validation API et les imports partagent le même ensemble fermé côté serveur ; les portraits ne donnent aucune permission.
