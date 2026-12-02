import type { AgentTool } from "../contracts/agent-tool.js";
import type { Webhooks } from "../contracts/webhooks.js";
import { WebhookFailure } from "../contracts/webhooks.js";
import { z } from "zod";
export function webhookReadTools(repo: Webhooks, owner: string): AgentTool[] {
  const safe =
    (work: (v: Record<string, unknown>) => Promise<unknown>) =>
    async (v: Record<string, unknown>) => {
      try {
        return { accepted: true, result: await work(v) };
      } catch (e) {
        if (e instanceof WebhookFailure)
          return { accepted: false, code: e.code };
        throw e;
      }
    };
  return [
    {
      name: "nora_webhook_list",
      description:
        "Lire les sources webhook de ce profil, sans clé de signature.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      call: safe(() => repo.list(owner)),
    },
    {
      name: "nora_webhook_get",
      description: "Lire une source et ses50 réceptions, sans payload ni clé.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", format: "uuid" } },
        required: ["id"],
        additionalProperties: false,
      },
      call: safe((v) => repo.get(owner, z.uuid().parse(v.id))),
    },
  ];
}
