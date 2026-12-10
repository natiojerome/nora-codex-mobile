import { state } from "./state.js";
import { canonicalId, liveIds, aliases } from "./catalog.js";
import {
  paths,
  matchPath,
  promptRouteIds,
  settingsPaths,
} from "./route-paths.js";
export interface Route {
  archives?: boolean;
  wallet: string | undefined;
  privateRequest: string | undefined;
  settingsTab?: "general" | "notifications" | "system" | undefined;
  agent?: string | undefined;
  notification: string | undefined;
  trash: boolean;
  id: string;
  design: boolean;
  mission: string | undefined;
  session: string | undefined;
  prompt: string | undefined;
  project: string | undefined;
  shared: string | undefined;
}
const uuid = (value: string | null | undefined) =>
  value &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : undefined;
const queryNames: Record<string, string> = {
  wallet: "wallet",
  privateRequest: "prive",
  settingsTab: "onglet",
  agent: "agent",
  notification: "notification",
  session: "conversation",
  mission: "run",
  project: "projet",
  prompt: "prompt",
  shared: "partage",
  trash: "corbeille",
  archives: "archives",
};
export function route(): Route {
  const legacy = /^#\/?S\d{3}(?:\?|$)/.test(location.hash);
  const [oldPath, oldQuery = ""] = location.hash.slice(1).split("?");
  const matched = legacy ? null : matchPath(location.pathname);
  const q = new URLSearchParams(legacy ? oldQuery : location.search);
  const get = (key: string) =>
    matched?.params[key] ?? q.get(queryNames[key]!) ?? q.get(key);
  const section = matched?.params.settingsTab ?? q.get("onglet");
  return {
    wallet: uuid(get("wallet")),
    privateRequest: uuid(matched?.params.private ?? get("privateRequest")),
    settingsTab: ["general", "notifications", "system"].includes(section ?? "")
      ? (section as "general" | "notifications" | "system")
      : undefined,
    agent: /^[a-z][a-z0-9-]{0,40}$/.test(q.get("agent") ?? "")
      ? q.get("agent")!
      : undefined,
    notification: uuid(get("notification")),
    id: legacy
      ? canonicalId(oldPath!.replace(/^\//, ""))
      : (matched?.id ?? "S003"),
    design: false,
    session: uuid(get("session")),
    mission: uuid(get("mission")),
    project: uuid(get("project")),
    prompt: uuid(get("prompt")),
    shared: uuid(get("shared")),
    trash: q.get("corbeille") === "true",
    archives: q.get("archives") === "true" && q.get("corbeille") !== "true",
  };
}
export function href(
  id: string,
  params: Record<string, string | undefined> = {},
) {
  if (!liveIds.has(id) && !aliases[id])
    throw Error("Unavailable product destination: " + id);
  id = canonicalId(id);
  const values = { ...params };
  if (
    [
      "S159",
      "S160",
      "S156",
      "S061",
      "S152",
      "S151",
      "S021",
      "S109",
      "S110",
      "S111",
      "S112",
      "S113",
      "S115",
      "S116",
      "S121",
      "S128",
    ].includes(id) &&
    state.session &&
    values.session === undefined
  )
    values.session = state.session;
  let path = paths[id]!;
  if (
    id === "S079" &&
    values.settingsTab &&
    Object.hasOwn(settingsPaths, values.settingsTab)
  ) {
    path = settingsPaths[values.settingsTab as keyof typeof settingsPaths];
    delete values.settingsTab;
  }
  const used = new Set<string>();
  if (id === "S021" && !values.session) path = "/conversation";
  path = path.replace(/:([a-z]+)/g, (_, key: string) => {
    used.add(key);
    return encodeURIComponent(values[key] ?? "selection");
  });
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value && !used.has(key) && queryNames[key])
      q.set(queryNames[key]!, value);
  return path + (q.size ? "?" + q : "");
}
export function normalizeLocation() {
  const r = route(),
    url = href(r.id, {
      wallet: r.wallet,
      private: r.privateRequest,
      settingsTab: r.settingsTab,
      agent: r.agent,
      notification: r.notification,
      session: r.session,
      mission: r.mission,
      project: r.project,
      prompt: r.prompt,
      shared: r.shared,
      trash: r.trash ? "true" : "",
      archives: r.archives ? "true" : "",
    });
  if (location.pathname + location.search + location.hash !== url)
    history.replaceState(history.state, "", url);
}
function visit(url: string) {
  if (location.pathname + location.search === url && !location.hash) return;
  const current = location.pathname + location.search;
  const nextIsPrompt = promptRouteIds.has(
    matchPath(new URL(url, location.origin).pathname)?.id ?? "",
  );
  const currentIsPrompt = promptRouteIds.has(route().id);
  const context = nextIsPrompt
    ? {
        noraOverlayOrigin: currentIsPrompt
          ? history.state?.noraOverlayOrigin
          : current,
        noraOverlayDepth: currentIsPrompt
          ? (history.state?.noraOverlayDepth ?? 0) + 1
          : 1,
      }
    : {};
  history.pushState({ nora: true, noraFrom: current, ...context }, "", url);
  window.dispatchEvent(new Event("nora-routechange"));
}
export function go(
  id: string,
  params: Record<string, string | undefined> = {},
) {
  visit(href(id, params));
}
export function goBack(fallback: string) {
  const from = history.state?.noraFrom;
  if (
    typeof from === "string" &&
    from.startsWith("/") &&
    !from.startsWith("//") &&
    from !== location.pathname + location.search
  ) {
    const previous = new URL(from, location.origin);
    if (
      previous.origin === location.origin &&
      matchPath(previous.pathname) &&
      !previous.hash
    ) {
      history.back();
      return;
    }
  }
  const safe = new URL(fallback, location.origin);
  if (safe.origin !== location.origin || !matchPath(safe.pathname)) return;
  history.replaceState({ nora: true }, "", safe.pathname + safe.search);
  window.dispatchEvent(new Event("nora-routechange"));
}
export function closePrompts() {
  const r = route();
  const fallback = href(r.session ? "S021" : "S003", { session: r.session });
  const source = history.state?.noraOverlayOrigin;
  const depth = history.state?.noraOverlayDepth;
  if (
    typeof source === "string" &&
    Number.isSafeInteger(depth) &&
    depth > 0 &&
    depth < history.length
  ) {
    const url = new URL(source, location.origin);
    const parent = matchPath(url.pathname);
    if (
      url.origin === location.origin &&
      parent &&
      !promptRouteIds.has(parent.id) &&
      !url.hash
    ) {
      history.go(-depth);
      return;
    }
  }
  history.replaceState({ nora: true }, "", fallback);
  window.dispatchEvent(new Event("nora-routechange"));
}
export function backToPrompts() {
  const from = history.state?.noraFrom;
  const parent =
    typeof from === "string"
      ? matchPath(new URL(from, location.origin).pathname)
      : null;
  if (parent && ["S109", "S113"].includes(parent.id)) goBack(href(parent.id));
  else go("S109", { session: route().session ?? "" });
}
export function initRouter(onNavigate: () => void) {
  window.addEventListener("popstate", onNavigate);
  window.addEventListener("nora-routechange", onNavigate);
  // Registered after action delegation: data-action links are already handled there.
  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const a = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (
      !a ||
      a.hasAttribute("data-native-navigation") ||
      a.hasAttribute("download") ||
      (a.target && a.target !== "_self")
    )
      return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.hash || !matchPath(url.pathname))
      return;
    event.preventDefault();
    visit(url.pathname + url.search);
  });
}
