import { screenById } from "./catalog.js";
export interface Route {
  id: string;
  design: boolean;
  mission: string | undefined;
  session: string | undefined;
  prompt: string | undefined;
  project: string | undefined;
  shared: string | undefined;
}
export function route(): Route {
  const hash = location.hash.slice(1);
  const [path, search = ""] = hash.split("?");
  const query = new URLSearchParams(search);
  const id = path?.replace(/^\//, "") ?? "S003";
  const uuid = (value: string | null) =>
    value && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined;
  return {
    id: screenById(id) || id === "catalogue" ? id : "S003",
    design: query.get("design") === "1",
    mission: uuid(query.get("mission")),
    session: uuid(query.get("session")),
    prompt: query.get("prompt") ?? undefined,
    project: uuid(query.get("project")),
    shared: uuid(query.get("shared")),
  };
}
export function href(
  id: string,
  params: Record<string, string | undefined> = {},
) {
  const q = new URLSearchParams();
  if (route().design) q.set("design", "1");
  for (const [key, value] of Object.entries(params))
    if (value) q.set(key, value);
  return `#/${id}${q.size ? "?" + q : ""}`;
}
export function go(
  id: string,
  params: Record<string, string | undefined> = {},
) {
  location.hash = href(id, params).slice(1);
}
