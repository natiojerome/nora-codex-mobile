import { request } from "./api.js";
import { state } from "./state.js";
import { href, route } from "./router.js";
import { fileControl, localFilePath } from "./chat-media.js";
import { esc, statuses } from "./ui.js";

interface Entry {
  sessionId: string;
  ref: string;
  at: string;
  title: string;
  project: string | null;
  archived: boolean;
  prompt: string;
  answer: string;
  attention: boolean;
  status: string;
}
interface Page {
  items: Entry[];
  next: string | null;
  pending: number;
  busy: number;
}
interface Health {
  database: boolean;
  free: number;
  total: number;
  update?: {
    status: string;
    checkedAt?: string;
    appliedAt?: string;
    reason?: string;
    wanted?: string;
  };
}
const owner = () => state.account?.account?.id ?? "";
let profile = "",
  ticket = 0,
  search: Record<string, string> = {},
  health: Health | undefined;
const pages = new Map<string, Page>(),
  errors = new Set<string>();
const key = () => route().id + ":" + (route().project ?? "");
export function resetOverview() {
  profile = owner();
  ticket++;
  pages.clear();
  errors.clear();
  search = {};
  health = undefined;
}
export async function prepareOverview(
  render: () => void,
  form?: HTMLFormElement,
  more = false,
) {
  if (profile !== owner()) resetOverview();
  if (!state.authenticated) return;
  const r = route(),
    k = key(),
    id = ++ticket;
  const diagnostic = r.id === "S079" && r.settingsTab === "system";
  if (!diagnostic && !["S003", "S004", "S009"].includes(r.id)) return;
  if (r.id === "S009" && !r.project) return;
  if (form) {
    search = {};
    for (const [field, value] of new FormData(form))
      if (typeof value === "string" && value.trim())
        search[field] = value.trim();
    pages.delete(k);
  }
  if (
    !form &&
    !more &&
    r.id === "S004" &&
    (pages.has(k) || !Object.keys(search).length)
  )
    return;
  const prev = pages.get(k);
  const current = () => ticket === id && profile === owner() && key() === k;
  errors.delete(k);
  try {
    if (diagnostic) {
      const result = await request<Health>("/diagnostic");
      if (!result.database || !Number.isFinite(result.free)) throw Error();
      if (current()) health = result;
    } else {
      const data: Record<string, string> =
        r.id === "S004"
          ? { mode: "search", ...search }
          : r.id === "S009"
            ? { mode: "files", project: r.project! }
            : { mode: "today" };
      for (const field of ["since", "until"])
        if (data[field]) {
          const date = new Date(data[field] + "T00:00:00");
          if (field === "until") date.setDate(date.getDate() + 1);
          data[field] = date.toISOString();
        }
      if (more && prev?.next) data.before = prev.next;
      const result = await request<Page>("/lookup", "POST", data);
      if (
        !Array.isArray(result?.items) ||
        !result.items.every(
          (i) => i && typeof i.ref === "string" && typeof i.answer === "string",
        )
      )
        throw Error();
      if (!current()) return;
      if (more && prev)
        result.items = [
          ...new Map(
            [...prev.items, ...result.items].map((i) => [i.ref, i]),
          ).values(),
        ];
      pages.set(k, result);
      if (pages.size > 15) pages.delete(pages.keys().next().value!);
    }
  } catch {
    if (current()) errors.add(k);
  }
  if (current()) render();
}
const date = (v?: string) =>
  v ? new Date(v).toLocaleString("fr-FR") : "Non communiquée";
const source = (e: Entry) =>
  href("S021", {
    session: e.sessionId,
    ...(e.status === "imported" ? {} : { mission: e.ref }),
  });
const label = (e: Entry) =>
  e.attention
    ? e.status === "blocked"
      ? "Débloquer le plan"
      : e.status === "failed"
        ? "Examiner l’échec"
        : e.status === "needs_reconciliation"
          ? "Vérifier les actions"
          : "Répondre"
    : (statuses[e.status] ?? "Importé");
const line = (e: Entry) =>
  `<a class="review-line" href="${source(e)}"><strong>${esc(e.title)}</strong><small>${esc([label(e), e.project, e.archived ? "Archive" : null, date(e.at)].filter(Boolean).join(" · "))}</small><span>${esc(e.prompt)}</span>${e.answer && !e.attention ? `<span>${esc(e.answer)}</span>` : ""}</a>`;
function current() {
  return profile === owner() ? pages.get(key()) : undefined;
}
const more = (p?: Page) =>
  p?.next
    ? '<button class="button soft" data-action="overview-more">Afficher la suite</button>'
    : "";
const unavailable = () =>
  errors.has(key())
    ? '<p role="status">Actualisation indisponible. <button class="button text" data-action="overview-refresh">Réessayer</button></p>'
    : "";
export function today(fallback: string) {
  const p = current(),
    pending = p?.items.filter((e) => e.attention) ?? [],
    results =
      p?.items.filter(
        (e) => !e.attention && e.status === "succeeded" && e.answer,
      ) ?? [];
  return (
    `<nav class="review-nav"><button class="button text" data-action="new-chat">Nouvelle demande</button><a href="${href("S004")}">Rechercher</a><a href="${href("S037")}">Activité</a></nav>${unavailable()}` +
    (p
      ? `<section class="card review-card"><h2>À traiter · ${p.pending}</h2><p class="hint">${p.busy} en cours</p>${pending.map(line).join("") || "<p>Aucune demande en attente de ta réponse.</p>"}${p.pending > pending.length ? more(p) : ""}</section>${results.length ? `<h3>Résultats disponibles</h3>${results.slice(0, 3).map(line).join("")}` : ""}`
      : "") +
    fallback
  );
}
export function lookup() {
  const p = current();
  const field = (id: string, label: string, type = "text") =>
    `<label class="field"><span>${label}</span><input type="${type}" name="${id}" maxlength="200" value="${esc(search[id])}"></label>`;
  const select = (id: string, label: string, options: Record<string, string>) =>
    `<label class="field"><span>${label}</span><select name="${id}"><option value="">Tous</option>${Object.entries(
      options,
    )
      .map(
        ([v, l]) =>
          `<option value="${v}" ${search[id] === v ? "selected" : ""}>${l}</option>`,
      )
      .join("")}</select></label>`;
  return `<form id="overview-search" class="card">${field("q", "Titre ou contenu", "search")}<details data-preserve-open data-key="overview-filters"><summary>Filtres</summary>${field("project", "Projet")}${field("file", "Nom de fichier cité")}${field("since", "Du", "date")}${field("until", "Au", "date")}${select("status", "État", Object.fromEntries(["running", "queued", "succeeded", "failed", "cancelled", "needs_reconciliation", "imported"].map((v) => [v, statuses[v] ?? "Importé"])))}${select("archive", "Conversations", { yes: "Archives", no: "Actives" })}</details><button class="button primary">Rechercher</button></form><p class="hint">Historique importé inclus · <a href="${href("S019", { trash: "true" })}">Voir la corbeille séparément</a></p>${unavailable()}${p ? p.items.map(line).join("") || "<p>Aucun résultat.</p>" : ""}${more(p)}`;
}
export function files() {
  const p = current();
  const links =
    p?.items.flatMap((e) =>
      Array.from(
        e.answer.matchAll(
          /\[([^\]\n]{1,250})\]\((\/projects\/[^)\n]+|https:\/\/[^\s)]+)\)/g,
        ),
        (m) => {
          const url = m[2]!,
            path = localFilePath(url);
          const control = path
            ? fileControl(path, m[1]!, e.sessionId)
            : url.startsWith("https://")
              ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(m[1])}</a>`
              : "";
          return control
            ? `<div class="review-line">${control}<a href="${source(e)}">${esc(e.title)} · ${date(e.at)}</a></div>`
            : "";
        },
      ),
    ) ?? [];
  return `<details class="card review-card" data-key="files" data-preserve-open><summary>Documents et liens cités</summary><p class="hint">Date de la réponse. Ouvre le document pour vérifier sa disponibilité.</p>${unavailable()}${links.join("") || (!p || errors.has(key()) ? "" : "Aucune référence trouvée.")}${more(p)}</details>`;
}
export function diagnosticPanel() {
  const h = profile === owner() ? health : undefined,
    u = h?.update;
  const names: Record<string, string> = {
    pending_idle: "Travail ou appel vocal en cours",
    deferred_disk: "Espace insuffisant",
    up_to_date: "À jour",
    applied: "Mise à jour appliquée",
    check_failed: "Registre indisponible",
    failed_validation: "Qualification échouée",
    rolled_back: "Version précédente rétablie",
    rejected_candidate: "Version écartée",
    uncertain: "Vérification requise",
  };
  return `<section class="settings-card"><h2>État du système</h2>${unavailable()}${h ? `<p>API et base accessibles · ${(h.free / 1073741824).toFixed(1)} Gio libres sur ${(h.total / 1073741824).toFixed(1)}</p><p>${esc(u ? (names[u.status] ?? u.status) : "Maintenance non renseignée")}</p><small>Dernier contrôle réussi · ${date(u?.checkedAt)}<br>Dernière installation · ${date(u?.appliedAt)}<br>Restauration testée · Non renseignée</small>` : ""}</section>`;
}
