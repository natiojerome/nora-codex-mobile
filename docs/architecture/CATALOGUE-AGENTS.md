# Catalogue des agents

Les instructions portables par défaut vivent dans teams/development/agents/*/AGENTS.md. Le manifeste relie identités, portraits et skills. Le générateur produit le catalogue typé ; --check détecte la dérive. profile/instructions.md décrit la coordination, distincte du spécialiste.

server/contracts/team.ts définit les contrats sans transport. Le compilateur server/core/agent-profile.ts produit du Markdown standard. dev-team-settings.ts résout les défauts et les surcharges avant inventaire ou planification. Les instructions et le portrait sont copiés dans la mission ; l’historique ne dépend pas du catalogue courant.

Les personnalisations par compte restent dans dev_team_settings JSONB. La migration 020 ajoute dev_team_operations avec reçus UUID, empreinte du contenu, version et RLS. POST /v1/team/operations et GET /v1/team/operations/:id passent par les routes UI fixes ; l’ancien PATCH est maintenu. Une transaction verrouille le compte, recherche d’abord un reçu puis vérifie la version. Une répétition identique renvoie son reçu même après d’autres changements.

Les opérations créent, modifient, retirent et restaurent. Identifiants personnalisés a-UUID stables ; 32 actifs, 64 créations conservées, 12 skills maximum ; contenu total validé à 16 000 caractères, personnalité 5 000 et chaque section de guide 1 800. La suppression conserve un tombstone et ne retire aucun fichier ni mission.

Le catalogue présente Nora et les spécialistes avec le même composant de carte. L’ouverture montre une fiche de profil en lecture (portrait, nom, rôle, disponibilité) ; Modifier ouvre Profil, Style, Skills et Exécution. Les guides sont dans les instructions avancées du Style. Le brouillon et l’opération inconnue restent distincts ; après conflit, l’utilisateur peut relire le profil actuel avant de reprendre son brouillon. Export AGENTS.md sans secrets ni paramètres de droits. Il ne constitue pas un enregistrement automatique de sous-agent natif. Modèles, permissions héritées, disponibilité et contenu du rôle sont séparés.

Les six choix de coordination validés sont décrits dans apps/web/assets/README.md : quatre IDs opaques conservés et deux ajouts drone/visiere. Les classes assistant restent distinctes des spécialistes homonymes. La validation API et les imports partagent le même ensemble fermé côté serveur ; les portraits ne donnent aucune permission.

## Agent principal et droits — 4 décembre

La coordinatrice reste un agent protégé : pas de suppression, désactivation ou changement de sa fonction principale. Sa fiche /agents?agent=principal compose les ressources existantes : préférences d’identité, personnalité installation, capacités, modèle moteur par défaut et mode global. Les sauvegardes restent indépendantes et conservent leurs mécanismes de confirmation. Il n’existe pas de nouvelle ligne principale dans le catalogue des spécialistes : aucun doublon ni migration de données.

agent-profile-view.ts partage cartes et présentation ; primary-agent.ts orchestre la fiche principale, ses lectures et le retour des sous-éditeurs. L’ancien lien global Personnalité redirige vers cette fiche. Réglages garde le compte, l’affichage et l’administration. Fournisseurs garde les connexions ; le modèle par défaut se choisit depuis la fiche. Une conversation conserve ses surcharges propres.

Les surcharges spécialistes acceptent executionPolicy (inherit, read-only, workspace-write, yolo). agent-execution.ts calcule le minimum entre la demande et le profil. Le résultat est figé dans chaque étape du plan, puis appliqué au fil et à la mission enfant. Les plans antérieurs sans champ restent en héritage. Une modification ultérieure du catalogue ne change pas un plan existant. Les JSONB existants suffisent ; pas de migration SQL. La garde de rollback bloque un runtime qui ignorerait les limites déjà enregistrées.

Les portraits non utilisés restent disponibles lors de l’édition ; ils ne sont plus affichés comme de faux membres. Les connexions MCP du principal ne sont pas propagées aux spécialistes. La fiche ne promet aucun réglage d’outils non raccordé.
