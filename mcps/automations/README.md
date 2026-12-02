# nora-automations

MCP local stdio, indépendant du client LLM. Dix outils : automation_list,
automation_get, schedule_create, automation_update, automation_run,
event_rule_list, event_rule_get, event_rule_put, webhook_list, webhook_get. L'horloge
indépendante est nora-automations.service ; le MCP ne doit pas rester ouvert pour
que les échéances fonctionnent.

Configuration du client MCP (processus local autorisé à lire le fichier privé) :

```json
{
  "mcpServers": {
    "nora-automations": {
      "command": "/usr/local/bin/node",
      "args": ["/opt/nora/mcps/automations/current/dist/main.js"],
      "env": {
        "NORA_AUTOMATIONS_PROFILE": "<uuid-du-profil>",
        "NORA_API_TOKEN_FILE": "/etc/nora/web-api-token",
        "NORA_AUTOMATIONS_API": "http://127.0.0.1:8787"
      }
    }
  }
}
```

Aucun secret brut dans ce fichier ou les arguments d'outil. Profil fixé au
démarrage, pas d'argument permettant au modèle d'en changer. URL loopback imposée,
redirections refusées et erreurs expurgées. Le secret serveur reste réservé au
processus de confiance ; ne pas en transmettre la valeur au modèle ou au
navigateur. Ce MCP local n'est pas un endpoint public multi-utilisateur.

Nora utilise les mêmes commandes métier comme outils dynamiques du harness,
sans clé serveur dans le HOME Codex. Les occurrences automatiques n'obtiennent
que les outils de lecture des tâches, afin de ne pas créer une boucle de routines.
Aucun autre harness n'a été exécuté en production pour cette qualification.

Création : id UUID stable + définition complète (nom, prompt/objectif, sessionId,
schedule, action, active, archived, notify). Les dates sont calculées au serveur.
Mises à jour : expectedVersion ; lire avant modifier. Pause : active=false.
Archive : archived=true, active=false ; conserve l'historique.
Run immédiat : operationId UUID réutilisé après réponse incertaine ; même
occurrence, sans déplacer l'horaire. Reprise d'une tâche : nouvelle échéance après
maintenant, pas de rafale historique.

Actions v1 : agent avec fournisseur/modèle/niveau explicites, ou script livré
workspace-summary. Lecture seule ; pas de shell utilisateur ni d'élévation de
droits. Les formats internes sont documentés et versionnés via l'API v1 ; ils
requièrent un adaptateur de conversations/workspaces dans un autre harness et ne
prétendent pas être un standard universel.

Développement : npm run build:modules ; npm run mcp:automations.
[Contrat complet](../../docs/specs/TACHES-RECURRENTES.md).

Événements internes : schedule peut être null (aucun minuteur). event_rule_put
prend un ID stable, expectedVersion et la définition complète : name,
source={kind:conversation|task|webhook,id}, status=succeeded|failed|cancelled,
targetTaskId, cooldownSeconds (60–86400), active, archived. Lire avant modifier.
Les sources et cibles appartiennent au profil fixé. Aucune émission/relecture
arbitraire d’événement ; règles futures seulement et refus visibles via get.
[Contrat événementiel](../../docs/specs/EVENEMENTS-INTERNES.md).

Sources webhook : webhook_list/get retournent uniquement les métadonnées et les
50 dernières réceptions. Aucune clé de signature ou payload, aucune émission
publique via MCP. Les règles webhook utilisent status=succeeded (événement reçu).
Créer/configurer/générer la clé depuis l’onglet Webhooks de /taches, puis activer
explicitement source et règle. [Contrat](../../docs/specs/WEBHOOKS-ENTRANTS.md).
