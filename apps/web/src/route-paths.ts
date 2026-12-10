export const promptRouteIds = new Set(["S109", "S110", "S111", "S112", "S113"]);
// Stable public paths; internal screen codes remain an implementation detail.
export const paths: Record<string, string> = {
  S159: "/prive",
  S160: "/prive/:private",
  S157: "/wallets",
  S158: "/wallets/:wallet",
  S156: "/outils",
  S155: "/notifications",
  S154: "/taches",
  S153: "/memoire",
  S152: "/reglages/personnalite",
  S151: "/skills",
  S003: "/",
  S001: "/connexion",
  S002: "/configuration",
  S004: "/recherche",
  S006: "/menu",
  S007: "/projets",
  S008: "/projets/nouveau",
  S009: "/projets/:project",
  S010: "/projets/:project/objectifs",
  S011: "/projets/:project/blocages",
  S012: "/projets/:project/reglages",
  S019: "/conversations",
  S021: "/conversations/:session",
  S122: "/nouvelle-conversation",
  S037: "/runs",
  S039: "/runs/:mission",
  S040: "/runs/:mission/journal",
  S055: "/reglages/fournisseurs",
  S061: "/connexions",
  S079: "/reglages",
  S083: "/reglages/session",
  S085: "/reglages/moteur",
  S089: "/reglages/export",
  S109: "/prompts",
  S110: "/prompts/nouveau",
  S111: "/prompts/:prompt/modifier",
  S112: "/prompts/:prompt/inserer",
  S113: "/prompts/actifs",
  S115: "/conversations/:session/pieces-jointes",
  S116: "/conversations/:session/reglages",
  S121: "/conversations/:session/modele",
  S125: "/lien-expire",
  S128: "/conversations/:session/options",
  S150: "/agents",
};
export const settingsPaths = {
  general: "/reglages",
  notifications: "/reglages/notifications",
  system: "/reglages/systeme",
} as const;
// Specific literals precede dynamic resource segments (e.g. prompts/nouveau).
const patterns = Object.entries(paths).sort(
  (a, b) => Number(a[1].includes(":")) - Number(b[1].includes(":")),
);
export function matchPath(
  pathname: string,
): { id: string; params: Record<string, string> } | null {
  for (const [settingsTab, path] of Object.entries(settingsPaths)) {
    if (settingsTab !== "general" && pathname.replace(/\/$/, "") === path)
      return { id: "S079", params: { settingsTab } };
  }
  if (pathname === "/conversation") return { id: "S021", params: {} };
  const parts = pathname.replace(/\/$/, "").split("/");
  for (const [id, pattern] of patterns) {
    const expected = pattern.replace(/\/$/, "").split("/");
    if (expected.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let valid = true;
    for (let i = 0; i < expected.length; i++) {
      const part = expected[i]!;
      if (part.startsWith(":")) {
        try {
          const value = decodeURIComponent(parts[i]!);
          if (
            !value ||
            value.includes("/") ||
            value.includes("\\") ||
            (value !== "selection" &&
              !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                value,
              ))
          ) {
            valid = false;
            break;
          }
          params[part.slice(1)] = value;
        } catch {
          valid = false;
          break;
        }
      } else if (part !== parts[i]) {
        valid = false;
        break;
      }
    }
    if (valid) return { id, params };
  }
  return null;
}
