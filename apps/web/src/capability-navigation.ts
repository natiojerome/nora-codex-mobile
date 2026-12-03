import { href } from "./router.js";
import { icon } from "./design-kit.js";
export function capabilityNavigation(active: string) {
  return `<nav class="capability-navigation" aria-label="Outils, skills et connexions MCP">${(
    [
      ["S156", "Outils", "terminal"],
      ["S151", "Skills", "puzzle"],
      ["S061", "MCP", "plug"],
    ] as const
  )
    .map(
      ([id, label, ico]) =>
        `<a href="${href(id)}" ${id === active ? 'aria-current="page"' : ""} aria-label="${id === "S061" ? "Connexions MCP" : label}">${icon(ico, 17)}<span>${label}</span></a>`,
    )
    .join("")}</nav>`;
}
