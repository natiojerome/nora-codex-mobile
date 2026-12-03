import type { Prompt, Preferences } from "./store.js";

const object = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const uuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
    value,
  );

// Browser documents predate the strict server contract. The caller preserves
// the raw document before projecting only supported, valid fields.
export function legacyProfile(value: unknown): {
  prompts: Prompt[];
  preferences: Partial<Preferences>;
  archived: string[];
} {
  const raw = object(value),
    preferences = object(raw.preferences);
  const prompts: Prompt[] = [];
  for (const candidate of Array.isArray(raw.prompts) ? raw.prompts : []) {
    const p = object(candidate);
    if (
      !uuid(p.id) ||
      typeof p.name !== "string" ||
      !p.name.trim() ||
      typeof p.body !== "string" ||
      p.body.length > 16000 ||
      (p.usage !== "insert" && p.usage !== "active") ||
      (p.scope !== "personal" && p.scope !== "conversation") ||
      (p.scope === "conversation" && !uuid(p.sessionId)) ||
      typeof p.updatedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T/.test(p.updatedAt) ||
      !Number.isFinite(Date.parse(p.updatedAt))
    )
      continue;
    prompts.push({
      id: p.id,
      name: p.name.trim().slice(0, 120),
      body: p.body,
      usage: p.usage as Prompt["usage"],
      scope: p.scope as Prompt["scope"],
      sessionId:
        p.scope === "conversation" ? (p.sessionId as string) : undefined,
      active: p.active === true,
      updatedAt: new Date(p.updatedAt).toISOString(),
      ...(typeof p.revision === "number" &&
      Number.isInteger(p.revision) &&
      p.revision > 0
        ? { revision: p.revision }
        : {}),
    });
  }
  return {
    prompts,
    preferences: {
      ...(typeof preferences.assistantName === "string" &&
      preferences.assistantName.trim() &&
      preferences.assistantName.trim().length <= 40 &&
      !/[\p{Cc}\p{Cf}]/u.test(preferences.assistantName)
        ? { assistantName: preferences.assistantName.trim().normalize("NFC") }
        : {}),
      ...(["nora", "alma", "zoe", "adam", "drone", "visiere"].includes(
        String(preferences.assistantAvatar),
      )
        ? {
            assistantAvatar:
              preferences.assistantAvatar as Preferences["assistantAvatar"],
          }
        : {}),
      ...(typeof preferences.name === "string"
        ? { name: preferences.name.slice(0, 70) }
        : {}),
      ...(preferences.scale === "normal" || preferences.scale === "large"
        ? { scale: preferences.scale as Preferences["scale"] }
        : {}),
      ...(typeof preferences.reduceMotion === "boolean"
        ? { reduceMotion: preferences.reduceMotion }
        : {}),
    },
    archived: Array.isArray(raw.archived)
      ? [...new Set(raw.archived.filter(uuid))]
      : [],
  };
}
