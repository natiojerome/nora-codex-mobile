import { href, route } from "./router.js";
export const navigationGroups = [
  {
    label: "Ton espace",
    kind: "primary",
    ids: ["S003", "S007", "S019", "S157", "S159"],
  },
  {
    label: "Équipe et capacités",
    kind: "tools",
    ids: ["S150", "S151", "S156", "S109", "S153"],
  },
  {
    label: "Pilotage et configuration",
    kind: "config",
    ids: ["S154", "S037", "S055", "S061"],
  },
] as const;
const contextual = new Set(["S159", "S109", "S151", "S156", "S152", "S061"]);
export function navigationHref(id: string) {
  return href(id, {
    session: contextual.has(id) ? (route().session ?? "") : "",
  });
}
