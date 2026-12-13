import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
export interface LocalMcpModule {
  id: string;
  name: string;
  serverName: string;
  version: string;
  transport: "stdio";
  status: "not_exposed";
  exposed: false;
  description: string;
  toolDetails: { name: string; description: string; readOnly: boolean }[];
}
export const localMcpMatches = (item: LocalMcpModule, query: string) =>
  (
    item.name +
    " " +
    item.serverName +
    " " +
    item.toolDetails.map((t) => t.name).join(" ")
  )
    .toLocaleLowerCase("fr")
    .includes(query.trim().toLocaleLowerCase("fr"));
export function localMcpCard(item: LocalMcpModule) {
  return `<details class="card mcp-service connection-service local-mcp-card" data-local-mcp="${esc(item.id)}"><summary class="mcp-card-open"><span class="capability-symbol">${icon("terminal", 22)}</span><span class="mcp-card-copy"><strong class="mcp-card-name">${esc(item.name)}</strong><span class="connection-service-heading"><span class="badge warn">Non raccordé</span><span class="mcp-service-facts">MCP local · ${item.toolDetails.length} outils déclarés</span></span></span>${icon("chevron", 16)}</summary><div class="local-mcp-detail"><p>${esc(item.description)}</p><p class="hint">Catalogue du module, découvert à la construction. Ses outils ne sont pas transmis au modèle.</p><dl class="capability-detail"><dt>Module</dt><dd>${esc(item.serverName)} · ${esc(item.version)}</dd><dt>Transport</dt><dd>Local · stdio</dd></dl>${item.toolDetails.map((t) => `<div class="capability-row"><span class="capability-copy"><strong>${esc(t.name)}</strong><small>${esc(t.description)}</small><span class="capability-facts"><span>${t.readOnly ? "Lecture ou aperçu" : "Droits à vérifier"}</span><span>Non exposé à Nora</span></span></span></div>`).join("")}</div></details>`;
}
