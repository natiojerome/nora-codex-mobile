import { legacyProfile } from "./legacy-profile.js";
import { ApiError, request } from "./api.js";
import { notify } from "./ui.js";
let defaultName = "Toi";
export function setDefaultName(value: string) {
  defaultName = value.trim() || "Toi";
}
export interface Prompt {
  id: string;
  name: string;
  body: string;
  usage: "insert" | "active";
  scope: "personal" | "conversation";
  sessionId: string | undefined;
  active: boolean;
  updatedAt: string;
  revision?: number;
}
export interface Preferences {
  assistantName: string;
  assistantAvatar: "nora" | "alma" | "zoe" | "adam" | "drone" | "visiere";
  name: string;
  scale: "normal" | "large";
  reduceMotion: boolean;
}
let prefix = "nora-station-v1:";
export function setStoreProfile(
  id: string,
  legacy?: string,
  namespace = false,
  legacyOwner?: string,
) {
  prefix =
    namespace || (legacy && id !== legacy)
      ? "nora-station-v1:profile:" + id + ":"
      : "nora-station-v1:";
  if (
    namespace &&
    legacyOwner === id &&
    !localStorage.getItem(prefix + "legacy-local-copied")
  ) {
    for (const key of ["prompts", "preferences", "archived", "titles"]) {
      const value = localStorage.getItem("nora-station-v1:" + key);
      if (value !== null && localStorage.getItem(prefix + key) === null)
        localStorage.setItem(prefix + key, value);
    }
    localStorage.setItem(prefix + "legacy-local-copied", "yes");
  }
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
let serverEnabled = false;
let serial: Promise<unknown> = Promise.resolve();
type Document = {
  prompts: Prompt[];
  preferences: Partial<Preferences>;
  archived: string[];
};
type Stored = { version: number; data: Document };
const versions = new Map<string, number>();
function cache(value: Stored, target = prefix) {
  if ((versions.get(target) ?? -1) > value.version) return;
  versions.set(target, value.version);
  for (const key of ["prompts", "preferences", "archived"] as const)
    localStorage.setItem(target + key, JSON.stringify(value.data[key]));
}
export function pendingProfileChanges(target = prefix) {
  try {
    return JSON.parse(
      localStorage.getItem(target + "pending-operations") ?? "[]",
    ) as { id: string; operation: Record<string, unknown> }[];
  } catch {
    return [];
  }
}
function backup(key: string, value: unknown) {
  if (localStorage.getItem(key) === null)
    localStorage.setItem(key, JSON.stringify(value));
}
export async function hydrateStore(enabled: boolean) {
  serverEnabled = enabled;
  if (!enabled) return;
  const target = prefix;
  let remote = await request<Stored>("/preferences");
  const pending = pendingProfileChanges();
  for (const original of pending) {
    let op = original;
    try {
      const receipt = await request<{ applied: boolean }>(
        "/preferences/operations/" + op.id,
      );
      if (!receipt.applied) {
        try {
          await request("/preferences/operations", "POST", op);
        } catch (e) {
          if (
            !(e instanceof ApiError) ||
            e.status !== 400 ||
            e.code !== "INVALID" ||
            op.operation.type !== "import"
          )
            throw e;
          const operation = {
            type: "import",
            data: legacyProfile(op.operation.data),
          };
          if (JSON.stringify(operation) === JSON.stringify(op.operation))
            throw e;
          // An explicit validation rejection cannot have committed. Keep its
          // original payload and give the corrected document a NEW receipt key.
          backup(target + "legacy-backup:" + op.id, op);
          const corrected = { id: crypto.randomUUID(), operation };
          localStorage.setItem(
            target + "pending-operations",
            JSON.stringify(
              pendingProfileChanges(target).map((v) =>
                v.id === op.id ? corrected : v,
              ),
            ),
          );
          op = corrected;
          await request("/preferences/operations", "POST", op);
        }
      }
      localStorage.setItem(
        target + "pending-operations",
        JSON.stringify(
          pendingProfileChanges(target).filter((v) => v.id !== op.id),
        ),
      );
      if (op.operation.type === "import")
        localStorage.setItem(target + "legacy-migrated", "yes");
    } catch {
      notify("Des modifications du profil restent à vérifier dans Réglages.");
    }
  }
  if (pending.length) remote = await request<Stored>("/preferences");
  if (
    !localStorage.getItem(target + "legacy-migrated") &&
    !pendingProfileChanges(target).some((op) => op.operation.type === "import")
  ) {
    const original = {
      prompts: read<unknown>("prompts", []),
      preferences: read<unknown>("preferences", {}),
      archived: read<unknown>("archived", []),
    };
    const data = legacyProfile(original);
    if (
      ["prompts", "preferences", "archived"].some(
        (key) => localStorage.getItem(target + key) !== null,
      )
    )
      backup(target + "legacy-backup", original);
    if (
      data.prompts.length ||
      Object.keys(data.preferences).length ||
      data.archived.length
    ) {
      await persist({ type: "import", data });
      remote = await request<Stored>("/preferences");
    }
    localStorage.setItem(target + "legacy-migrated", "yes");
  }
  cache(remote, target);
}
function persist(operation: Record<string, unknown>): Promise<void> {
  const target = prefix;
  const run = serial.then(async () => {
    if (prefix !== target)
      throw Error("Le profil a changé. Reviens sur le profil d’origine.");
    const existing = pendingProfileChanges().find(
      (p) => JSON.stringify(p.operation) === JSON.stringify(operation),
    );
    if (!existing && pendingProfileChanges().length)
      throw Error(
        "Vérifie les modifications en attente dans Réglages avant une nouvelle modification.",
      );
    const op = existing ?? { id: crypto.randomUUID(), operation };
    if (!existing)
      localStorage.setItem(
        target + "pending-operations",
        JSON.stringify([...pendingProfileChanges(), op]),
      );
    let result: Stored;
    try {
      result = await request<Stored>("/preferences/operations", "POST", op);
    } catch (e) {
      const receipt = await request<{ applied: boolean }>(
        "/preferences/operations/" + op.id,
      ).catch(() => ({ applied: false }));
      if (!receipt.applied) throw e;
      result = await request<Stored>("/preferences");
    }
    localStorage.setItem(
      target + "pending-operations",
      JSON.stringify(
        pendingProfileChanges(target).filter((v) => v.id !== op.id),
      ),
    );
    cache(result, target);
  });
  serial = run.catch(() => {});
  return run;
}
function writeLocal(name: string, value: unknown) {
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
export async function savePrompt(
  p: Prompt,
  expectedRevision = p.revision ??
    prompts().find((v) => v.id === p.id)?.revision ??
    0,
) {
  if (serverEnabled) {
    await persist({
      type: "prompt",
      prompt: p,
      expectedRevision,
    });
    return;
  }
  writeLocal("prompts", [...prompts().filter((v) => v.id !== p.id), p]);
}
export async function removePrompt(
  id: string,
  expectedRevision = prompts().find((v) => v.id === id)?.revision ?? 0,
) {
  if (serverEnabled) {
    await persist({
      type: "remove-prompt",
      id,
      expectedRevision,
    });
    return;
  }
  writeLocal(
    "prompts",
    prompts().filter((v) => v.id !== id),
  );
}
export function preferences(): Preferences {
  const p = read<Partial<Preferences>>("preferences", {});
  return {
    name: typeof p?.name === "string" ? p.name.slice(0, 70) : defaultName,
    assistantName:
      typeof p?.assistantName === "string" &&
      p.assistantName.trim() &&
      p.assistantName.length <= 40
        ? p.assistantName.trim().normalize("NFC")
        : "Nora",
    assistantAvatar: [
      "nora",
      "alma",
      "zoe",
      "adam",
      "drone",
      "visiere",
    ].includes(p?.assistantAvatar ?? "")
      ? p.assistantAvatar!
      : "nora",
    scale: p?.scale === "large" ? "large" : "normal",
    reduceMotion: p?.reduceMotion === true,
  };
}
export async function savePreferences(p: Preferences) {
  if (serverEnabled) {
    const old = preferences(),
      patch = Object.fromEntries(
        Object.entries(p).filter(([k, v]) => v !== old[k as keyof Preferences]),
      );
    await persist({ type: "preferences", patch });
    return;
  }
  writeLocal("preferences", p);
}
export function title(session: string) {
  const t = read<Record<string, string>>("titles", {});
  return typeof t?.[session] === "string" ? t[session] : undefined;
}
export function rename(session: string, value: string) {
  writeLocal("titles", {
    ...read<Record<string, string>>("titles", {}),
    [session]: value.trim().slice(0, 120),
  });
}
export function serverListsEnabled() {
  return serverEnabled;
}
export function archived(): string[] {
  const a = read<unknown>("archived", []);
  return Array.isArray(a)
    ? a.filter((x): x is string => typeof x === "string")
    : [];
}
export async function archive(session: string) {
  if (serverEnabled) {
    await persist({ type: "archive", id: session, archived: true });
    return;
  }
  writeLocal("archived", [...new Set([...archived(), session])]);
}
export async function restore(session: string) {
  if (serverEnabled) {
    await persist({ type: "archive", id: session, archived: false });
    return;
  }
  writeLocal(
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
      void savePrompt({ ...p, sessionId: to }).catch(() =>
        notify("Prompt à vérifier dans ton profil."),
      );
  const name = title(from);
  if (name) rename(to, name);
  sessionStorage.setItem(
    "nora-new-sessions",
    JSON.stringify(newSessions().filter((id) => id !== from)),
  );
}

export function forgetPendingChange(id: string) {
  localStorage.setItem(
    prefix + "pending-operations",
    JSON.stringify(pendingProfileChanges().filter((v) => v.id !== id)),
  );
}

export async function refreshStore() {
  if (serverEnabled) await hydrateStore(true);
}

/** Refresh list data without migrations or replaying pending profile operations. */
export async function reloadProfileLists() {
  if (!serverEnabled) return;
  const target = prefix;
  const run = serial.then(async () => {
    if (prefix !== target) return;
    const value = await request<Stored>("/preferences");
    if (prefix === target) cache(value, target);
  });
  serial = run.catch(() => {});
  await run;
}
