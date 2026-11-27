import { state } from "./state.js";
import { canonicalId, liveIds, aliases } from "./catalog.js";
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
    id: canonicalId(id),
    design: false,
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
  if (!liveIds.has(id) && !aliases[id])
    throw Error("Unavailable product destination: " + id);
  id = canonicalId(id);
  const q = new URLSearchParams();
  if (
    [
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
    !params.session
  )
    q.set("session", state.session);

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
