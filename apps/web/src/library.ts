import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route } from "./router.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
import { pageRefresh } from "./page-toolbar.js";
import { showOverlay, overlayKind } from "./overlays.js";
type Snapshot = {
  id: string;
  sourceLabel: string;
  createdAt: string;
  artifactCount: number;
  byteCount: number;
};
type Job = {
  id: string;
  previewId: string;
  snapshotId: string;
  selected: string[];
  replacements: string[];
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  applied: { id: string; key: string }[];
  checkpointId?: string;
  error?: string;
};
type Status = {
  state: string;
  lastSavedAt?: string;
  error?: string;
  job?: Job;
};
type Preview = {
  id: string;
  snapshot: Snapshot;
  items: {
    id: string;
    name: string;
    kind: string;
    scope: string;
    action: "create" | "same" | "conflict" | "unavailable";
    reason?: string;
  }[];
};
let owner: string | undefined,
  generation = 0,
  status: Status | undefined,
  loading = false,
  busy = false,
  error = "",
  snapshots: Snapshot[] = [],
  cursor: string | null = null,
  preview: Preview | undefined,
  selected = new Set<string>(),
  screen: "list" | "preview" | "job" = "list";
let restoreId: string | undefined;
const messages: Record<string, string> = {
  UNAVAILABLE: "Bibliothèque indisponible. Réessaie dans quelques instants.",
  CONNECTION_REQUIRED:
    "Connecte la Bibliothèque dans les connexions MCP de ton compte.",
  INVALID: "Ce contenu ou ce format ne peut pas être restauré.",
  CONFLICT:
    "Le contenu a changé depuis l’aperçu. Actualise avant de réessayer.",
  LIMIT:
    "La bibliothèque a atteint sa capacité. Aucun contenu existant n’a été supprimé.",
  BUSY: "Une restauration est déjà en cours.",
  OUTCOME_UNKNOWN:
    "La confirmation manque. La prochaine tentative vérifiera le reçu du serveur.",
  NOT_FOUND:
    "Ce contenu ou son projet n’est pas disponible sur cette installation.",
};
const message = (code?: string) =>
  messages[(code ?? "").replace(/^LIBRARY_/, "")] ??
  "Cette opération est indisponible. Réessaie.";
const date = (v?: string) =>
  v
    ? new Date(v).toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";
function current() {
  const id = state.account?.account?.id;
  if (owner !== id) {
    resetLibrary();
    owner = id;
  }
  return !!id;
}
export function resetLibrary() {
  generation++;
  owner = undefined;
  status = undefined;
  loading = false;
  busy = false;
  error = "";
  snapshots = [];
  cursor = null;
  preview = undefined;
  restoreId = undefined;
  selected = new Set();
  screen = "list";
}
const active = () =>
  status?.job?.status === "queued" || status?.job?.status === "running";
export function librarySettingsMarkup() {
  current();
  const label = active()
    ? "Restauration en cours"
    : status?.state === "saved"
      ? "Sauvegardé le " + date(status.lastSavedAt)
      : status?.state === "not_connected"
        ? "Bibliothèque à connecter"
        : status?.state === "saving"
          ? "Sauvegarde en cours"
          : status?.state === "error"
            ? message(status.error)
            : status?.state === "pending"
              ? "Sauvegarde en attente"
              : "Lecture de la sauvegarde…";
  return `<section class="settings-card library-card"><div class="library-card-head"><div><h2>Skills et agents</h2><p class="muted" role="status">${esc(label)}</p></div>${pageRefresh("library-refresh", "Actualiser la sauvegarde", loading)}</div>${error && overlayKind() !== "library" ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}<div class="settings-actions"><button type="button" class="button soft" data-action="library-sync" ${busy || active() ? "disabled" : ""}>Sauvegarder</button><button type="button" class="button primary" data-action="library-open" ${busy ? "disabled" : ""}>${active() ? "Voir la restauration" : "Restaurer"}</button></div></section>`;
}
export async function prepareLibrary(render: () => void, force = false) {
  if (!current() || loading || (status && !force)) return;
  const gen = generation;
  loading = true;
  try {
    const next = await request<Status>("/library/status");
    if (gen === generation) {
      status = next;
      error = "";
    }
  } catch (e) {
    if (gen === generation)
      error = e instanceof ApiError ? message(e.code) : message();
  } finally {
    if (gen === generation) {
      loading = false;
      render();
      renderLibrary();
    }
  }
}
function snapshotRows() {
  return snapshots.length
    ? snapshots
        .map(
          (s) =>
            `<div class="library-snapshot"><div><strong>${esc(date(s.createdAt))}</strong><small>${esc(s.sourceLabel)} · ${s.artifactCount} éléments</small></div><div class="library-row-actions"><button type="button" class="iconbutton" data-action="library-download" data-id="${esc(s.id)}" aria-label="Télécharger la sauvegarde du ${esc(date(s.createdAt))}" ${busy ? "disabled" : ""}>${icon("download", 18)}</button><button type="button" class="button soft" data-action="library-preview" data-id="${esc(s.id)}" ${busy ? "disabled" : ""}>Choisir</button></div></div>`,
        )
        .join("")
    : `<p class="empty">${busy ? "Lecture des sauvegardes…" : "Aucune sauvegarde disponible sur ce compte."}</p>`;
}
export function renderLibrary() {
  if (overlayKind() !== "library" || !current()) return;
  let body = "",
    footer = "";
  if (screen === "list") {
    body =
      (status?.job
        ? `<button class="button text" data-action="library-job">Dernière restauration</button>`
        : "") + snapshotRows();
    if (cursor)
      body += `<button class="button soft" data-action="library-more" ${busy ? "disabled" : ""}>Voir la suite</button>`;
    footer = pageRefresh(
      "library-list-refresh",
      "Actualiser les sauvegardes",
      busy,
    );
  }
  if (screen === "preview" && preview) {
    body = `<p class="muted">Sauvegarde du ${esc(date(preview.snapshot.createdAt))}. Un point de retour sera enregistré avant la restauration.</p><div class="library-select-actions"><button type="button" class="button text" data-action="library-select-all">Tout sélectionner</button><button type="button" class="button text" data-action="library-select-none">Tout décocher</button></div><div class="library-choices">${preview.items.map((item) => `<label class="library-choice ${item.action === "unavailable" ? "unavailable" : ""}"><input type="checkbox" data-library-choice="${esc(item.id)}" ${selected.has(item.id) ? "checked" : ""} ${item.action === "unavailable" || busy ? "disabled" : ""}><span><strong>${esc(item.action === "conflict" ? "Remplacer « " + item.name + " »" : item.name)}</strong><small>${item.kind === "skill" ? "Skill" : item.kind === "agent" ? "Agent" : "Nora"} · ${item.scope === "project" ? "Projet" : "Compte"} · ${item.action === "create" ? "À créer" : item.action === "same" ? "Identique" : item.action === "conflict" ? "Conflit" : "Indisponible"}</small>${item.reason ? `<small>${esc(item.reason)}</small>` : ""}</span></label>`).join("")}</div>`;
    footer = `<button type="button" class="button soft" data-action="library-back" ${busy ? "disabled" : ""}>Retour</button><button type="button" class="button primary" data-action="library-restore" ${busy || !selected.size ? "disabled" : ""}>Restaurer (${selected.size})</button>`;
  }
  if (screen === "job") {
    const j = status?.job;
    body = j
      ? `<div class="library-job" role="status"><strong>${j.status === "completed" ? "Restauration terminée" : j.status === "failed" ? "Restauration interrompue" : j.status === "cancelled" ? "Restauration arrêtée" : "Restauration en cours"}</strong><progress max="${Math.max(1, j.selected.length)}" value="${j.applied.length}"></progress><p>${j.applied.length} / ${j.selected.length} éléments restaurés</p>${j.error ? `<p class="account-error">${esc(message(j.error))}</p>` : ""}${j.checkpointId && !active() ? `<button class="button soft" data-action="library-preview" data-id="${esc(j.checkpointId)}">Voir le point de retour</button>` : ""}</div>`
      : "<p>Lecture de la restauration…</p>";
    footer =
      j?.status === "failed"
        ? `<button class="button soft" data-action="library-discard" ${busy ? "disabled" : ""}>Terminer ici</button><button class="button primary" data-action="library-resume" ${busy ? "disabled" : ""}>Reprendre</button>`
        : `<button class="button soft" data-action="library-back">Sauvegardes</button>`;
  }
  showOverlay(
    "library",
    "Restaurer skills et agents",
    `<div class="library-panel" aria-busy="${busy}">${error ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}${body}</div>`,
    { footer },
  );
}
async function readList(append = false) {
  const result = await request<{
    items: Snapshot[];
    nextCursor: string | null;
  }>(
    "/library/snapshots" +
      (append && cursor ? "?cursor=" + encodeURIComponent(cursor) : ""),
  );
  snapshots = append ? [...snapshots, ...result.items] : result.items;
  cursor = result.nextCursor;
}
async function download(id: string) {
  const boundOwner = owner,
    boundGeneration = generation;
  const snapshot = await request<{
      manifest: {
        schema: string;
        artifacts: {
          id: string;
          files: { path: string; digest: string; size: number }[];
        }[];
      };
    }>("/library/snapshots/" + id),
    files: Record<string, Uint8Array> = {
      "manifest.json": new TextEncoder().encode(
        JSON.stringify(snapshot.manifest, null, 2),
      ),
    },
    contents = new Map<string, Uint8Array>();
  let size = 0;
  for (const a of snapshot.manifest.artifacts)
    for (const f of a.files) {
      if (
        !/^[a-f0-9-]{36}$/.test(a.id) ||
        !/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/.test(
          f.path,
        ) ||
        f.path.split("/").some((s) => s === ".." || s === ".")
      )
        throw Error(message("INVALID"));
      let bytes = contents.get(f.digest);
      if (!bytes) {
        const blob = await request<{ base64: string }>(
          "/library/snapshots/" + id + "/blobs/" + f.digest,
        );
        bytes = Uint8Array.from(atob(blob.base64), (c) => c.charCodeAt(0));
        const hash = [
          ...new Uint8Array(
            await crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer),
          ),
        ]
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("");
        if (hash !== f.digest) throw Error(message("INVALID"));
        contents.set(f.digest, bytes);
      }
      if (bytes.length !== f.size) throw Error(message("INVALID"));
      size += bytes.length;
      if (size > 67108864) throw Error(message("LIMIT"));
      files["artifacts/" + a.id + "/" + f.path] = bytes;
    }
  const { zipSync } = await import("./vendor/fflate.js");
  if (
    !state.authenticated ||
    boundGeneration !== generation ||
    boundOwner !== state.account?.account?.id
  )
    throw new ApiError("Le profil a changé.", 409, "STALE_PROFILE");
  const bytes = zipSync(files, { level: 0 }),
    url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes).buffer], { type: "application/zip" }),
    ),
    link = document.createElement("a");
  link.href = url;
  link.download = "nora-bibliotheque-" + id + ".zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function libraryAction(
  name: string,
  target: HTMLElement,
  render: () => void,
) {
  if (!current() || busy) return;
  const gen = generation;
  busy = true;
  error = "";
  try {
    if (name === "library-open") {
      screen =
        status?.job && (active() || status.job.status === "failed")
          ? "job"
          : "list";
      showOverlay("library", "Restaurer skills et agents", "");
      renderLibrary();
      if (screen === "list") await readList();
    } else if (name === "library-job") screen = "job";
    else if (name === "library-refresh") {
      status = await request<Status>("/library/status");
    } else if (name === "library-list-refresh" || name === "library-back") {
      screen = "list";
      preview = undefined;
      await readList();
    } else if (name === "library-more") await readList(true);
    else if (name === "library-sync")
      status = await request<Status>("/library/sync", "POST", {});
    else if (name === "library-preview") {
      preview = await request<Preview>("/library/preview", "POST", {
        id: target.dataset.id,
      });
      restoreId = crypto.randomUUID();
      selected = new Set(
        preview.items
          .filter((i) => i.action === "create" || i.action === "same")
          .map((i) => i.id),
      );
      screen = "preview";
    } else if (name === "library-select-all") {
      selected = new Set(
        preview?.items
          .filter((i) => i.action !== "unavailable")
          .map((i) => i.id),
      );
    } else if (name === "library-select-none") selected.clear();
    else if (name === "library-restore" && preview) {
      if (
        status?.job?.status === "failed" &&
        status.job.checkpointId === preview.snapshot.id
      )
        status = await request<Status>("/library/discard", "POST", {});
      const job = await request<Job>("/library/restore", "POST", {
        id: (restoreId ??= crypto.randomUUID()),
        previewId: preview.id,
        selected: [...selected],
        replacements: preview.items
          .filter((i) => i.action === "conflict" && selected.has(i.id))
          .map((i) => i.id),
      });
      status = { state: "restoring", job };
      screen = "job";
    } else if (name === "library-resume" && status?.job) {
      const j = status.job,
        job = await request<Job>("/library/restore", "POST", {
          id: j.id,
          previewId: j.previewId,
          selected: j.selected,
          replacements: j.replacements,
        });
      status = { state: "restoring", job };
    } else if (name === "library-discard") {
      status = await request<Status>("/library/discard", "POST", {});
      screen = "list";
      await readList();
    } else if (name === "library-download")
      await download(target.dataset.id ?? "");
  } catch (e) {
    if (gen === generation)
      error =
        e instanceof ApiError
          ? message(e.code)
          : e instanceof Error
            ? e.message
            : message();
  } finally {
    if (gen === generation) {
      busy = false;
      render();
      renderLibrary();
    }
  }
}
document.addEventListener("change", (event) => {
  const input = event.target;
  if (
    !(input instanceof HTMLInputElement) ||
    !input.dataset.libraryChoice ||
    busy
  )
    return;
  input.checked
    ? selected.add(input.dataset.libraryChoice)
    : selected.delete(input.dataset.libraryChoice);
  renderLibrary();
});
export function initLibrary(render: () => void) {
  setInterval(() => {
    if (
      !state.authenticated ||
      busy ||
      loading ||
      !(
        (route().id === "S079" &&
          (route().settingsTab ?? "general") === "general") ||
        overlayKind() === "library"
      )
    )
      return;
    void prepareLibrary(render, true);
  }, 5000);
}
