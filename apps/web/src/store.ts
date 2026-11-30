export interface Prompt {
  id: string;
  name: string;
  body: string;
  usage: "insert" | "active";
  scope: "personal" | "conversation";
  sessionId: string | undefined;
  active: boolean;
  updatedAt: string;
}
export interface Preferences {
  name: string;
  scale: "normal" | "large";
  reduceMotion: boolean;
}
let prefix = "nora-station-v1:";
export function setStoreProfile(id: string, legacy?: string) {
  prefix =
    legacy && id !== legacy
      ? "nora-station-v1:profile:" + id + ":"
      : "nora-station-v1:";
  const previous = sessionStorage.getItem("nora-browser-profile");
  if (previous && previous !== id) {
    const entries = Object.entries(sessionStorage).filter(
      ([k]) =>
        k.startsWith("nora-") &&
        !k.startsWith("nora-profile-cache:") &&
        k !== "nora-browser-profile",
    );
    sessionStorage.setItem(
      "nora-profile-cache:" + previous,
      JSON.stringify(entries),
    );
    for (const [k] of entries) sessionStorage.removeItem(k);
    try {
      for (const [k, v] of JSON.parse(
        sessionStorage.getItem("nora-profile-cache:" + id) ?? "[]",
      ))
        sessionStorage.setItem(k, v);
    } catch {
      /* corrupt tab draft */
    }
  }
  sessionStorage.setItem("nora-browser-profile", id);
  return !!previous && previous !== id;
}

function read<T>(name: string, fallback: T): T {
  try {
    return (
      (JSON.parse(localStorage.getItem(prefix + name) ?? "null") as T) ??
      fallback
    );
  } catch {
    return fallback;
  }
}
function write(name: string, value: unknown) {
  localStorage.setItem(prefix + name, JSON.stringify(value));
}
export function prompts(): Prompt[] {
  const value = read<unknown>("prompts", []);
  return Array.isArray(value)
    ? value.filter(
        (p): p is Prompt =>
          p &&
          typeof p.id === "string" &&
          /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
            p.id,
          ) &&
          typeof p.name === "string" &&
          typeof p.body === "string" &&
          (p.usage === "insert" || p.usage === "active") &&
          (p.scope === "personal" || p.scope === "conversation"),
      )
    : [];
}
export function savePrompt(p: Prompt) {
  const all = prompts().filter((x) => x.id !== p.id);
  all.push(p);
  write("prompts", all);
}
export function removePrompt(id: string) {
  write(
    "prompts",
    prompts().filter((p) => p.id !== id),
  );
}
export function preferences(): Preferences {
  const p = read<Partial<Preferences>>("preferences", {});
  return {
    name:
      typeof p?.name === "string"
        ? p.name.slice(0, 70)
        : prefix === "nora-station-v1:"
          ? "Jérôme"
          : "Toi",
    scale: p?.scale === "large" ? "large" : "normal",
    reduceMotion: p?.reduceMotion === true,
  };
}
export function savePreferences(p: Preferences) {
  write("preferences", p);
}
export function title(session: string) {
  const t = read<Record<string, string>>("titles", {});
  return typeof t?.[session] === "string" ? t[session] : undefined;
}
export function rename(session: string, value: string) {
  write("titles", {
    ...read<Record<string, string>>("titles", {}),
    [session]: value.trim().slice(0, 120),
  });
}
export function archived(): string[] {
  const a = read<unknown>("archived", []);
  return Array.isArray(a)
    ? a.filter((x): x is string => typeof x === "string")
    : [];
}
export function archive(session: string) {
  write("archived", [...new Set([...archived(), session])]);
}

export function restore(session: string) {
  write(
    "archived",
    archived().filter((id) => id !== session),
  );
}

// UI placeholders are not existing server sessions. Bind local preferences once
// the first idempotent submission receives the runtime's durable session ID.
function newSessions(): string[] {
  try {
    return JSON.parse(
      sessionStorage.getItem("nora-new-sessions") ?? "[]",
    ) as string[];
  } catch {
    return [];
  }
}
export function newSession(id: string = crypto.randomUUID()) {
  sessionStorage.setItem(
    "nora-new-sessions",
    JSON.stringify([...newSessions(), id]),
  );
  return id;
}
export function isNewSession(id: string) {
  return newSessions().includes(id);
}
export function bindNewSession(from: string, to: string) {
  if (!isNewSession(from)) return;
  for (const p of prompts())
    if (p.scope === "conversation" && p.sessionId === from)
      savePrompt({ ...p, sessionId: to });
  const name = title(from);
  if (name) rename(to, name);
  sessionStorage.setItem(
    "nora-new-sessions",
    JSON.stringify(newSessions().filter((id) => id !== from)),
  );
}
