import { details, selection } from "./conversations.js";
import { executionLabel } from "./execution.js";
import type { LocalMcpModule } from "./local-mcps.js";
import { pageRefresh } from "./page-toolbar.js";
import { assistantName } from "./assistant.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { frame } from "./components.js";
import { esc } from "./ui.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { icon } from "./design-kit.js";
import { capabilityNavigation } from "./capability-navigation.js";
import type { Screen } from "./catalog.js";
interface ExtraConnection {
  managedService?: string;
  id: string;
  name: string;
  status: string;
  enabled: boolean;
  projectIds: string[] | null;
  truncated: boolean;
  toolDetails: {
    name: string;
    description: string;
    readOnly: boolean | null;
    digest: string;
    access: "read" | "write" | null;
    alias: string;
  }[];
}
let localMcps: LocalMcpModule[] = [];
let extra: ExtraConnection[] | null = null,
  extraTruncated = false;
interface Definition {
  name: string;
  description: string;
  readOnly: boolean;
  origin: "local" | "mcp";
  service?: string;
  remoteName?: string;
}
interface Service {
  id: string;
  configured: boolean;
  connected: boolean;
  tools: number;
  truncated?: boolean;
  toolDetails?: {
    name: string;
    description: string;
    readOnly: boolean | null;
  }[];
}
interface ToolRow {
  id: string;
  name: string;
  description: string;
  origin: "local" | "mcp";
  source: string;
  readOnly: boolean | null;
  exposure: string;
  alias?: string | undefined;
  service?: string;
}
const labels: Record<string, string> = {
  projects: "Projets",
  memory: "Mémoire",
  conversations: "Conversations",
  vault: "Coffre",
};
let definitions: Definition[] | null = null,
  services: Service[] | null = null,
  policy: { projectTools: boolean; memoryTools: boolean } | null = null;
let loading = false,
  errors: string[] = [],
  query = "",
  filter = "all",
  generation = 0;
let verifiedAt = "";
export function resetTools() {
  generation++;
  extra = null;
  localMcps = [];
  extraTruncated = false;
  definitions = null;
  services = null;
  policy = null;
  loading = false;
  errors = [];
  query = "";
  filter = "all";
  if (overlayKind() === "tool-details") closeOverlay();
}
export async function prepareTools(id: string, render: () => void) {
  if (id !== "S156") {
    generation++;
    if (overlayKind() === "tool-details") closeOverlay();
    return;
  }
  if (!state.authenticated) return;
  const ticket = ++generation,
    owner = state.account?.account?.id;
  extra = null;
  localMcps = [];
  extraTruncated = false;
  definitions = null;
  services = null;
  policy = null;
  errors = [];
  loading = true;
  render();
  const results = await Promise.allSettled([
    request<{ items: Definition[] }>("/tools"),
    request<{ services: Service[] }>("/data/status"),
    request<{ projectTools: boolean; memoryTools: boolean }>("/mcp/policy"),
    state.account?.mcpConnections
      ? request<{ items: ExtraConnection[]; truncated: boolean }>(
          "/mcp/connections?catalog=1",
        )
      : Promise.resolve({ items: [], truncated: false }),
    request<{ items: LocalMcpModule[] }>("/mcp/local"),
  ]);
  if (
    ticket !== generation ||
    owner !== state.account?.account?.id ||
    !state.authenticated ||
    route().id !== "S156"
  )
    return;
  verifiedAt = new Date().toLocaleTimeString("fr-FR");
  const [tools, mcp, access, external, localCatalog] = results;
  if (localCatalog.status === "fulfilled") localMcps = localCatalog.value.items;
  else errors.push("Catalogue des modules MCP locaux indisponible.");
  if (external.status === "fulfilled") {
    extra = external.value.items;
    extraTruncated = external.value.truncated;
  } else errors.push("Catalogue des serveurs ajoutés indisponible.");
  if (tools.status === "fulfilled") definitions = tools.value.items;
  else errors.push("Catalogue des outils indisponible.");
  if (mcp.status === "fulfilled") services = mcp.value.services;
  else errors.push("Catalogue MCP indisponible.");
  if (access.status === "fulfilled") policy = access.value;
  else errors.push("Autorisations MCP non vérifiées.");
  loading = false;
  render();
}
function rows(): ToolRow[] {
  const local = (definitions ?? [])
    .filter((t) => t.origin === "local")
    .map((t) => ({
      ...t,
      id: "local:" + t.name,
      source: "Outils locaux",
      exposure: "Intégré",
    }));
  const remote = (services ?? [])
    .filter((s) => !extra?.some((item) => item.managedService === s.id))
    .flatMap((s) =>
      (s.connected ? (s.toolDetails ?? []) : []).map((t) => {
        const alias = definitions?.find(
          (d) =>
            d.origin === "mcp" && d.service === s.id && d.remoteName === t.name,
        );
        const enabled =
          policy &&
          (s.id === "projects"
            ? policy.projectTools
            : s.id === "memory"
              ? policy.memoryTools
              : false);
        return {
          ...t,
          id: s.id + ":" + t.name,
          origin: "mcp" as const,
          service: s.id,
          source: labels[s.id] ?? s.id,
          alias: alias?.name,
          exposure: !definitions
            ? "Accès non vérifié"
            : alias
              ? policy
                ? enabled
                  ? assistantName() + " · lecture"
                  : assistantName() + " · désactivé"
                : "Accès non vérifié"
              : "MCP seulement",
        };
      }),
    );
  const added = (extra ?? []).flatMap((s) =>
    s.toolDetails.map((t) => ({
      ...t,
      id: "external:" + s.id + ":" + t.name,
      origin: "mcp" as const,
      service: s.id,
      source: s.name + (s.managedService ? " · Compte Nora" : ""),
      exposure: !s.enabled
        ? "Suspendu"
        : s.status !== "connected"
          ? "À reconnecter"
          : s.projectIds !== null &&
              route().session &&
              !s.projectIds.includes(
                details.get(route().session!)?.project?.id ?? "",
              )
            ? "Projet non autorisé"
            : !t.access
              ? "Non autorisé"
              : assistantName() +
                " · " +
                (t.access === "read" ? "lecture" : "action") +
                (s.projectIds !== null ? " · projets" : ""),
    })),
  );
  const modules = localMcps.flatMap((s) =>
    s.toolDetails.map((t) => ({
      ...t,
      id: "local-module:" + s.id + ":" + t.name,
      origin: "mcp" as const,
      service: s.id,
      source: s.name + " · MCP local",
      alias: s.exposed ? "local_" + s.resource + "_" + t.name : undefined,
      exposure: s.exposed
        ? "Nora · " + (t.readOnly ? "lecture" : "action")
        : "Non raccordé · non transmis au modèle",
    })),
  );
  return [...local, ...remote, ...added, ...modules];
}
const permission = (t: ToolRow) =>
  t.readOnly === null
    ? "Droits non précisés"
    : t.origin === "mcp"
      ? t.readOnly
        ? "Lecture annoncée"
        : "Écriture possible annoncée"
      : t.readOnly
        ? "Lecture"
        : "Action";
function resultRows() {
  const all = rows(),
    items = all.filter(
      (t) =>
        (filter === "all" || filter === t.origin) &&
        (t.name + " " + t.description + " " + t.source + " " + (t.alias ?? ""))
          .toLocaleLowerCase("fr")
          .includes(query.toLocaleLowerCase("fr")),
    );
  return `<p class="capability-count" role="status">${loading ? "Découverte des outils…" : items.length + " outil" + (items.length > 1 ? "s" : "") + " affiché" + (items.length > 1 ? "s" : "")}</p>${items.length ? '<div class="capability-list">' + items.map((t) => `<button class="capability-row" data-action="tools-detail" data-tool="${esc(t.id)}"><span class="capability-symbol">${icon(t.origin === "local" ? "terminal" : "plug", 18)}</span><span class="capability-copy"><strong>${esc(t.name)}</strong><small>${esc(t.description)}</small><span class="capability-facts"><span>${esc(t.source)}</span><span>${esc(t.exposure)}</span></span></span>${icon("chevron", 16)}</button>`).join("") + "</div>" : loading ? "" : !definitions && !services && errors.length ? '<p class="empty-state">Inventaire indisponible. Actualise pour réessayer.</p>' : '<p class="empty-state">Aucun outil dans cette sélection.</p>'}`;
}
export function filterTools(value: string) {
  query = value;
  const host = document.querySelector("#tools-results");
  if (host) host.innerHTML = resultRows();
}
export function toolsPage(meta: Screen) {
  const missing = (services ?? []).filter(
    (s) => !s.connected || s.truncated || (!s.toolDetails && s.tools > 0),
  );
  const toolbar = `<div id="tools-toolbar">${capabilityNavigation("S156")}<label class="field"><span class="sr-only">Rechercher un outil</span><input id="tool-search" type="search" value="${esc(query)}" placeholder="Outil, usage ou connexion…"></label><div class="segment" aria-label="Provenance des outils">${[
    ["all", "Tous"],
    ["local", "Locaux"],
    ["mcp", "MCP"],
  ]
    .map(
      ([value, label]) =>
        `<button data-action="tools-filter" data-filter="${value}" class="${filter === value ? "selected" : ""}" aria-pressed="${filter === value}">${label}</button>`,
    )
    .join("")}</div></div>`;
  return frame(
    meta,
    toolbar +
      `${pageRefresh("tools-refresh", "Actualiser les outils", loading)}${route().session ? `<section class="card"><strong>${esc(details.get(route().session!)?.title ?? "Cette conversation")}</strong><p>${esc(selection()?.model ?? "Modèle non communiqué")} · ${esc(executionLabel())}</p><small>${loading ? "Contrôle en cours" : "Inventaire demandé à " + esc(verifiedAt)} · La prise en charge par le modèle reste à vérifier.</small><a class="button text" href="${href("S061")}">Gérer les connexions</a></section>` : ""}${errors.map((e) => `<p class="account-error" role="alert">${esc(e)}</p>`).join("")}${extraTruncated ? '<p class="capability-warning" role="status">Inventaire des serveurs ajoutés limité à1000outils. Consulte leurs connexions pour le détail.</p>' : ""}${missing.length ? `<p class="capability-warning" role="status">Inventaire MCP partiel : ${missing.map((s) => esc(labels[s.id] ?? s.id)).join(", ")}. <a href="${href("S061")}">Vérifier les connexions</a></p>` : ""}<div id="tools-results">${resultRows()}</div><details class="capability-limits"><summary>Périmètre de cet inventaire</summary><p>« MCP seulement » signifie que le serveur annonce cet outil ; Nora ne l’expose pas au modèle. Ses droits annoncés restent indicatifs.</p><p>Les outils locaux sont injectés dans les conversations interactives, si le modèle sait utiliser des outils. Les automatisations et sous-agents ont des restrictions supplémentaires. Le mode d’exécution reste celui de la demande.</p><p>Les outils internes de Codex et des fournisseurs ne sont pas énumérés par ces API. Les connexions MCP natives directes de Codex sont actuellement bloquées par la politique du moteur.</p></details>`,
    { title: "Outils", subtitle: "Actions et provenance" },
  );
}
export async function toolsAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "tools-refresh") {
    await prepareTools("S156", render);
    return;
  }
  if (action === "tools-filter") {
    filter = ["all", "local", "mcp"].includes(target.dataset.filter ?? "")
      ? target.dataset.filter!
      : "all";
    render();
    return;
  }
  if (action !== "tools-detail") return;
  const tool = rows().find((t) => t.id === target.dataset.tool);
  if (!tool) return;
  showOverlay(
    "tool-details",
    tool.name,
    `<p>${esc(tool.description)}</p><dl class="capability-detail"><dt>Provenance</dt><dd>${esc(tool.source)}</dd><dt>Accès</dt><dd>${esc(tool.exposure)}</dd><dt>Type d’action</dt><dd>${esc(permission(tool))}</dd>${tool.alias ? `<dt>Nom transmis au modèle</dt><dd><code>${esc(tool.alias)}</code></dd>` : ""}</dl>${tool.origin === "mcp" ? `<p class="hint">Les annotations viennent du serveur MCP et ne constituent pas une autorisation. Les outils exposés suivent les droits accordés et le mode d’exécution de la demande.</p><a class="button soft" href="${href("S061")}">Gérer la connexion MCP</a>` : '<p class="hint">Cet outil est fourni par Nora. Il respecte les contrôles de son service ; le mode YOLO ne remplace pas ces contrôles.</p>'}`,
  );
}
