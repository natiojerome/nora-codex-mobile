import { z } from "zod";
import { AdminFailure, adminHash, type AdminDriver } from "@nora/admin-core";
import type { Request } from "./index.js";
const schedule = z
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
  .superRefine((s, ctx) => {
    try {
      new Intl.DateTimeFormat("fr", { timeZone: s.timezone });
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid timezone" });
    }
    if (
      !["hourly", "half_hourly"].includes(s.frequency) &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time ?? "")
    )
      ctx.addIssue({ code: "custom", message: "Explicit time required" });
    if (s.frequency === "weekly" && s.weekday === undefined)
      ctx.addIssue({ code: "custom", message: "Explicit weekday required" });
    if (s.frequency === "monthly" && s.dayOfMonth === undefined)
      ctx.addIssue({ code: "custom", message: "Explicit day required" });
  });
export const adminTaskDefinition = z.strictObject({
  name: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(16000),
  sessionId: z.uuid().toLowerCase(),
  schedule: schedule.nullable(),
  action: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("script"),
      scriptId: z.literal("workspace-summary"),
    }),
    z.strictObject({
      kind: z.literal("agent"),
      engine: z.strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
        effort: z.string().max(30).nullable(),
      }),
    }),
  ]),
  active: z.boolean(),
  archived: z.boolean(),
  notify: z.boolean(),
});
export const taskAdminChange = z.strictObject({
  action: z.literal("upsert"),
  id: z.uuid().toLowerCase(),
  definition: adminTaskDefinition,
});
type Task = z.infer<typeof adminTaskDefinition> & {
  id: string;
  version: number;
};
function normalized(raw: Record<string, unknown>): Task {
  const definition = adminTaskDefinition.parse(
    Object.fromEntries(
      [
        "name",
        "prompt",
        "sessionId",
        "schedule",
        "action",
        "active",
        "archived",
        "notify",
      ].map((k) => [k, raw[k]]),
    ),
  );
  return {
    ...definition,
    id: z.uuid().parse(raw.id),
    version: z.number().int().positive().parse(raw.version),
  };
}
export class TaskAdminDriver implements AdminDriver {
  constructor(private readonly request: Request) {}
  async read() {
    const tasks = await this.request("GET", "/v1/automations");
    if (!Array.isArray(tasks)) throw new AdminFailure("UNAVAILABLE");
    return tasks
      .map((t) => normalized(t as Record<string, unknown>))
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  view(raw: unknown) {
    return {
      tasks: raw,
      scope: "current-profile",
      rollbackScope: "definition-only; already triggered work is not undone",
    };
  }
  async target(raw: unknown, input: unknown) {
    const tasks = structuredClone(raw as Task[]),
      c = taskAdminChange.parse(input),
      old = tasks.find((t) => t.id === c.id);
    if (!old && c.definition.archived) throw new AdminFailure("INVALID");
    const value = {
      ...c.definition,
      id: c.id,
      version: (old?.version ?? 0) + 1,
    };
    return [...tasks.filter((t) => t.id !== c.id), value].sort((a, b) =>
      a.id.localeCompare(b.id),
    );
  }
  async rollback(before: unknown, after: unknown) {
    const old = before as Task[],
      next = after as Task[],
      changed = next.filter(
        (t) =>
          adminHash(t) !== adminHash(old.find((x) => x.id === t.id) ?? null),
      );
    if (changed.length !== 1) throw new AdminFailure("CONFLICT");
    const current = changed[0]!,
      prior = old.find((t) => t.id === current.id);
    return [
      ...next.filter((t) => t.id !== current.id),
      {
        ...(prior ?? { ...current, active: false, archived: true }),
        version: current.version + 1,
      },
    ].sort((a, b) => a.id.localeCompare(b.id));
  }
  async write(before: unknown, after: unknown) {
    if (adminHash(await this.read()) !== adminHash(before))
      throw new AdminFailure("CONFLICT");
    const old = before as Task[],
      target = after as Task[],
      changed = target.filter(
        (t) =>
          adminHash(t) !== adminHash(old.find((x) => x.id === t.id) ?? null),
      );
    if (changed.length > 1) throw new AdminFailure("DENIED");
    for (const task of changed) {
      const { id, version: _version, ...definition } = task;
      await this.request("PUT", "/v1/automations/" + id, {
        expectedVersion: old.find((t) => t.id === id)?.version ?? 0,
        definition,
      });
    }
  }
}
