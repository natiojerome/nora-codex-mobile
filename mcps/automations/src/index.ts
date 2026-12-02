import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
export type Request = (
  method: string,
  path: string,
  body?: unknown,
  key?: string,
) => Promise<unknown>;
const id = z.uuid();
const definition = z.strictObject({
  name: z.string().min(1).max(120),
  prompt: z.string().min(1).max(16000),
  sessionId: id,
  schedule: z
    .strictObject({
      frequency: z.enum([
        "half_hourly",
        "hourly",
        "daily",
        "weekdays",
        "weekly",
        "monthly",
      ]),
      timezone: z.string().min(1).max(100),
      time: z.string().optional(),
      minute: z.number().int().min(0).max(59).optional(),
      weekday: z.number().int().min(0).max(6).optional(),
      dayOfMonth: z.number().int().min(1).max(28).optional(),
    })
    .nullable(),
  action: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("script"),
      scriptId: z.literal("workspace-summary"),
    }),
    z.strictObject({
      kind: z.literal("agent"),
      engine: z.strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        model: z.string().min(1).max(200),
        effort: z.string().max(30).nullable(),
      }),
    }),
  ]),
  active: z.boolean(),
  archived: z.boolean(),
  notify: z.boolean(),
});
export function createServer(request: Request) {
  const server = new McpServer({ name: "nora-automations", version: "0.1.0" });
  const register = <T extends z.ZodRawShape>(
    name: string,
    description: string,
    schema: z.ZodObject<T>,
    readOnly: boolean,
    work: (value: z.infer<typeof schema>) => Promise<unknown>,
  ) => {
    server.registerTool(
      name,
      {
        description,
        inputSchema: schema,
        annotations: {
          readOnlyHint: readOnly,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (input) => {
        try {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(await work(input)),
              },
            ],
          };
        } catch (e) {
          const code =
            e instanceof Error &&
            /^(INVALID|CONFLICT|NOT_FOUND|UNAVAILABLE|UNAUTHENTICATED)$/.test(
              e.message,
            )
              ? e.message
              : "UNAVAILABLE";
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ error: { code } }),
              },
            ],
          };
        }
      },
    );
  };
  register(
    "automation_list",
    "List this account's scheduled tasks, next date and unread results.",
    z.strictObject({}),
    true,
    () => request("GET", "/v1/automations"),
  );
  register(
    "automation_get",
    "Read task definition/version and its last 50 actual occurrences.",
    z.strictObject({ id }),
    true,
    (v) => request("GET", "/v1/automations/" + v.id),
  );
  register(
    "schedule_create",
    "Create a readonly task with an explicit timezone/calendar or schedule=null for events only, and an existing conversation. UUID is the stable operation ID; read it after an uncertain reply. Never invent hours or enable a routine without the user's request.",
    z.strictObject({ id, definition }),
    false,
    (v) =>
      request("PUT", "/v1/automations/" + v.id, {
        expectedVersion: 0,
        definition: v.definition,
      }),
  );
  register(
    "automation_update",
    "Update, pause, resume or archive a task using its last read version. Full definition required; pausing does not cancel an already dispatched run.",
    z.strictObject({
      id,
      expectedVersion: z.number().int().positive(),
      definition,
    }),
    false,
    (v) =>
      request("PUT", "/v1/automations/" + v.id, {
        expectedVersion: v.expectedVersion,
        definition: v.definition,
      }),
  );
  register(
    "automation_run",
    "Request one run without changing the schedule. Reuse operationId on uncertain response. Existing capacity/budgets apply.",
    z.strictObject({ id, operationId: id }),
    false,
    (v) =>
      request("POST", "/v1/automations/" + v.id + "/run", {}, v.operationId),
  );
  const ruleDefinition = z.strictObject({
    name: z.string().trim().min(1).max(120),
    source: z.strictObject({
      kind: z.enum(["conversation", "task", "webhook"]),
      id,
    }),
    status: z.enum(["succeeded", "failed", "cancelled"]),
    targetTaskId: id,
    cooldownSeconds: z.number().int().min(60).max(86400),
    active: z.boolean(),
    archived: z.boolean(),
  });
  register(
    "event_rule_list",
    "List internal event rules of this fixed account.",
    z.strictObject({}),
    true,
    () => request("GET", "/v1/event-rules"),
  );
  register(
    "event_rule_get",
    "Read a rule/version and last 50 event decisions. Does not replay an event.",
    z.strictObject({ id }),
    true,
    (v) => request("GET", "/v1/event-rules/" + v.id),
  );
  register(
    "event_rule_put",
    "Create/update/pause/archive an explicitly requested event rule. UUID and expectedVersion0 for creation, read version otherwise. Existing task target, exact source and cooldown. No historical replay, event injection or new permissions.",
    z.strictObject({
      id,
      expectedVersion: z.number().int().nonnegative(),
      definition: ruleDefinition,
    }),
    false,
    (v) =>
      request("PUT", "/v1/event-rules/" + v.id, {
        expectedVersion: v.expectedVersion,
        definition: v.definition,
      }),
  );
  register(
    "webhook_list",
    "List webhook sources without signing keys.",
    z.strictObject({}),
    true,
    () => request("GET", "/v1/webhooks"),
  );
  register(
    "webhook_get",
    "Read source and50 receipts without payload or key.",
    z.strictObject({ id }),
    true,
    (v) => request("GET", "/v1/webhooks/" + v.id),
  );
  return server;
}
