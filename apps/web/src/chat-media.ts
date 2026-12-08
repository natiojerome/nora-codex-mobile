import {
  entryRow,
  directoryBody,
  explorerHeader,
  explorerBreadcrumbs,
  explorerState,
  metadata,
  sizeLabel,
  fileIcon,
  type FileEntry,
} from "./file-explorer-view.js";
import { icon } from "./design-kit.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { esc } from "./ui.js";
import { showOverlay, overlayKind } from "./overlays.js";
import { copyChatText } from "./chat-clipboard.js";
type Content =
  | {
      kind: "directory";
      path: string;
      parent: string | null;
      entries: FileEntry[];
      truncated: boolean;
    }
  | {
      kind: "file";
      path: string;
      parent: string;
      name: string;
      mime: string;
      bytes: number;
      modifiedAt?: string;
      base64: string;
    };
const previewRetries = new WeakMap<HTMLImageElement, number>();
const collapsedImages = new Set<string>();
const failedImages = new Set<string>();
let currentText = "";
let disposePdf: (() => void) | undefined;
let generation = 0,
  downloadUrl = "",
  currentPath = "",
  currentSession = "";
function release() {
  disposePdf?.();
  disposePdf = undefined;
  generation++;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = "";
  currentText = "";
}
document.addEventListener("nora-overlay-change", release);
window.addEventListener("pagehide", release);
document.addEventListener("nora-auth-expired", release);
document.addEventListener(
  "error",
  (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement) {
      if (
        image.closest(".chat-image-preview") &&
        new URL(image.src).pathname.endsWith("/files/raw")
      ) {
        const attempt = previewRetries.get(image) ?? 0;
        if (attempt < 3) {
          previewRetries.set(image, attempt + 1);
          const src = image.src;
          setTimeout(
            () => {
              if (image.isConnected && image.src === src) {
                image.removeAttribute("src");
                image.src = src;
              }
            },
            500 * (attempt + 1),
          );
        }
      }
      failedImages.add(image.src);
      if (failedImages.size > 32)
        failedImages.delete(failedImages.values().next().value!);
      image
        .closest(".chat-image,.chat-image-stage")
        ?.classList.add("has-error");
    }
  },
  true,
);
document.addEventListener(
  "load",
  (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement) {
      previewRetries.delete(image);
      failedImages.delete(image.src);
      image
        .closest(".chat-image,.chat-image-stage")
        ?.classList.remove("has-error");
    }
  },
  true,
);
export function localFilePath(value: string): string | null {
  if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\?)/i.test(value)) return null;
  try {
    const path = decodeURIComponent(value.split("#")[0]!);
    if (
      path.startsWith("/assets/") ||
      path.startsWith("/ui/") ||
      /[\x00-\x1f\\]/.test(path)
    )
      return null;
    return path;
  } catch {
    return null;
  }
}
export function fileControl(path: string, label: string, session?: string) {
  return session
    ? `<button type="button" class="button text chat-file-link" data-action="chat-file-open" data-path="${esc(path)}" data-session="${esc(session)}">${esc(label || path)}</button>`
    : `${esc(label)} (${esc(path)})`;
}
export function rawFileUrl(session: string, path: string, download = false) {
  const profile = state.account?.account?.id;
  return (
    "/ui/sessions/" +
    encodeURIComponent(session) +
    "/files/raw?" +
    new URLSearchParams({
      path,
      profile: profile ?? "",
      ...(download ? { download: "true" } : {}),
    })
  );
}
export function imageMarkup(
  src: string,
  alt: string,
  file?: { session: string; path: string },
) {
  const hidden = collapsedImages.has(src),
    label = alt.trim() || "Image",
    download = file ? rawFileUrl(file.session, file.path, true) : src;
  const name = file
    ? file.path.split("/").at(-1) || "image"
    : src.startsWith("data:")
      ? "image"
      : new URL(src, location.origin).pathname.split("/").at(-1) || "image";
  return `<figure class="chat-image markdown-image-shell ${hidden ? "collapsed" : ""} ${failedImages.has(src) ? "has-error" : ""}"><figcaption class="chat-image-tools markdown-image-toolbar"><span>${icon("image", 15)}<strong title="${esc(label)}">${esc(label)}</strong></span><span><a href="${esc(download)}" download="${esc(name)}" aria-label="Télécharger ${esc(label)}" title="Télécharger">${icon("download", 16)}</a><button type="button" data-action="chat-image-toggle" aria-label="${hidden ? "Afficher" : "Masquer"} ${esc(label)}" title="${hidden ? "Afficher l’image" : "Masquer l’image"}" aria-expanded="${!hidden}">${icon(hidden ? "eye" : "close", 16)}</button></span></figcaption><button type="button" class="markdown-image-preview ${file ? "chat-image-preview" : ""}" data-action="${file ? "chat-file-open" : "chat-image-open"}" ${file ? `data-session="${esc(file.session)}" data-path="${esc(file.path)}"` : ""} aria-label="Ouvrir ${esc(label)}${file ? " dans les fichiers" : ""}"><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer"></button><button type="button" class="markdown-image-reopen" data-action="chat-image-toggle">${icon("eye", 15)}<span>Afficher l’image</span></button><p class="chat-image-error" role="status">Image indisponible. Ouvre-la pour réessayer.</p></figure>`;
}
let currentDirectory = "",
  currentName = "";
type PanelOptions = NonNullable<Parameters<typeof showOverlay>[3]> & {
  back?: string | null;
  status?: string;
  busy?: boolean;
};
function showFile(title: string, body: string, options: PanelOptions = {}) {
  const status = options.status ?? "",
    back =
      options.back === undefined
        ? currentName
          ? currentDirectory
          : currentDirectory.split("/").slice(0, -1).join("/") || null
        : options.back;
  showOverlay("chat-file", title, body, {
    header: explorerHeader(currentSession, currentPath, back, options.busy),
    toolbar:
      options.toolbar ??
      explorerBreadcrumbs(currentSession, currentDirectory, currentName),
    footer: `<div class="file-explorer-footer"><span id="chat-file-count">${esc(status)}</span><span title="${esc(currentPath || "Dossier de la conversation")}">${esc(currentDirectory || (currentSession ? "Dossier de la conversation" : "Workspaces"))}</span></div>`,
  });
  document
    .querySelector("#settings")
    ?.setAttribute("aria-label", "Explorateur de fichiers");
}
function imageViewer(src: string, alt: string, download = src) {
  showOverlay(
    "chat-image",
    alt || "Image",
    `<div class="chat-image-stage"><img src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer"><p class="chat-image-error" role="alert">L’image ne peut pas être chargée. <button type="button" class="button text" data-action="chat-image-retry">Réessayer</button></p></div><p>Utilise Taille réelle puis fais défiler pour examiner les détails.</p>`,
    {
      toolbar: `<div class="chat-media-tools"><button type="button" class="button text" data-action="chat-image-zoom" aria-pressed="false">Taille réelle</button><a class="button text" href="${esc(download)}" download="image">Télécharger</a></div>`,
    },
  );
}
let workspaceAfter: string | null = null;
const workspaceChoices = new Map<string, { id: string; label: string }>();
async function workspaceChooser(more = false) {
  release();
  currentSession = "";
  currentPath = "";
  currentDirectory = "";
  currentName = "";
  if (!more) {
    workspaceChoices.clear();
    workspaceAfter = null;
  }
  showFile("Fichiers", explorerState("Chargement des dossiers"), {
    busy: true,
  });
  const ticket = generation,
    account = state.account?.account?.id;
  try {
    const page = await request<{
      items: {
        id: string;
        workspace: string;
        title?: string;
        project?: { name: string };
      }[];
      nextAfter: string | null;
    }>(
      "/sessions" +
        (workspaceAfter ? "?after=" + encodeURIComponent(workspaceAfter) : ""),
    );
    if (
      ticket !== generation ||
      account !== state.account?.account?.id ||
      overlayKind() !== "chat-file"
    )
      return;
    for (const session of page.items)
      if (!workspaceChoices.has(session.workspace))
        workspaceChoices.set(session.workspace, {
          id: session.id,
          label:
            session.project?.name ??
            (session.workspace === "demo"
              ? "Espace personnel"
              : (session.title ?? session.workspace)),
        });
    workspaceAfter = page.nextAfter;
    showFile(
      "Fichiers",
      `<ul class="chat-file-list file-entry-list">${[...workspaceChoices.values()].map((s) => entryRow({ name: s.label, path: "", kind: "directory" }, s.id)).join("")}</ul>${!workspaceChoices.size ? explorerState("Aucun dossier de conversation") : ""}${workspaceAfter ? '<button type="button" class="button text" data-action="chat-file-more-workspaces">Charger la suite</button>' : ""}<p class="file-explorer-notice">Dossiers des conversations accessibles à ce profil.</p>`,
      {
        status: `${workspaceChoices.size} dossier${workspaceChoices.size > 1 ? "s" : ""}`,
        back: null,
      },
    );
  } catch (e) {
    if (
      ticket === generation &&
      account === state.account?.account?.id &&
      overlayKind() === "chat-file"
    )
      showFile(
        "Fichiers",
        `<p role="alert">${esc(e instanceof Error ? e.message : "Dossiers indisponibles")}</p><button type="button" class="button text" data-action="chat-file-workspaces">Réessayer</button>`,
      );
  }
}
document.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.id !== "chat-file-filter")
    return;
  const query = input.value.toLocaleLowerCase();
  let count = 0;
  document
    .querySelectorAll<HTMLElement>(".chat-file-list [data-file-name]")
    .forEach((row) => {
      row.hidden = !(row.dataset.fileName ?? "")
        .toLocaleLowerCase()
        .includes(query);
      if (!row.hidden) count++;
    });
  const empty = document.querySelector<HTMLElement>("#chat-file-no-results");
  if (empty) empty.hidden = count > 0;
  const counter = document.querySelector("#chat-file-count");
  if (counter)
    counter.textContent = count + " élément" + (count > 1 ? "s" : "");
});
let directoryMemory:
  | {
      session: string;
      path: string;
      account: string | undefined;
      filter: string;
      scroll: number;
    }
  | undefined;
async function openFile(
  session: string,
  path: string,
  restoreDirectory = false,
) {
  if (!session) return;
  const search = document.querySelector<HTMLInputElement>("#chat-file-filter"),
    area = document.querySelector<HTMLElement>("#settings .overlay-body");
  if (search)
    directoryMemory = {
      session: currentSession,
      path: currentDirectory,
      account: state.account?.account?.id,
      filter: search.value,
      scroll: area?.scrollTop ?? 0,
    };
  const originSession = state.session;
  release();
  currentSession = session;
  currentPath = path;
  showFile(
    "Fichiers",
    `<div role="status">${explorerState("Chargement…")}</div>`,
    { busy: true },
  );
  const ticket = generation,
    account = state.account?.account?.id;
  try {
    const data = await request<Content>(
      "/sessions/" +
        encodeURIComponent(session) +
        "/files?" +
        new URLSearchParams({ path }),
    );
    if (
      ticket !== generation ||
      state.session !== originSession ||
      state.account?.account?.id !== account ||
      overlayKind() !== "chat-file"
    )
      return;
    currentPath = data.path;
    currentName = data.kind === "file" ? data.name : "";
    currentDirectory = data.kind === "directory" ? data.path : data.parent;
    if (data.kind === "directory") {
      showFile(
        "Fichiers",
        directoryBody(data.entries, session, data.truncated),
        {
          back: data.parent,
          status:
            data.entries.length +
            " élément" +
            (data.entries.length > 1 ? "s" : ""),
        },
      );
      const memory = directoryMemory;
      if (
        restoreDirectory &&
        memory?.session === session &&
        memory.path === data.path &&
        memory.account === account
      ) {
        const input =
          document.querySelector<HTMLInputElement>("#chat-file-filter");
        if (input) {
          input.value = memory.filter;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
        requestAnimationFrame(() => {
          if (generation === ticket) {
            const body = document.querySelector<HTMLElement>(
              "#settings .overlay-body",
            );
            if (body) body.scrollTop = memory.scroll;
          }
        });
      }
      return;
    }
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    downloadUrl = URL.createObjectURL(new Blob([bytes], { type: data.mime }));
    const image = data.mime.startsWith("image/");
    currentText =
      data.mime === "text/plain" ? new TextDecoder().decode(bytes) : "";
    const body = image
      ? `<div class="file-media-preview"><img src="data:${data.mime};base64,${data.base64}" alt="${esc(data.name)}"></div>`
      : data.mime === "text/plain"
        ? `<div class="file-text-preview-wrap"><pre class="chat-file-text file-text-preview"><code>${esc(new TextDecoder().decode(bytes.subarray(0, 200000)))}</code></pre>${bytes.length > 200000 ? '<p class="file-explorer-notice">Aperçu limité à 200 ko ; le téléchargement contient le fichier complet.</p>' : ""}</div>`
        : data.mime === "application/pdf"
          ? '<div id="chat-pdf-reader" class="pdf-reader"><span class="pdf-reader-state" role="status">Chargement du lecteur PDF…</span></div>'
          : explorerState("Aperçu indisponible");
    const entry: FileEntry = {
      name: data.name,
      path: data.path,
      kind: "file",
      bytes: data.bytes,
      ...(data.modifiedAt ? { modifiedAt: data.modifiedAt } : {}),
    };
    const preview = `<section class="file-preview"><header><span class="file-entry-icon">${icon(fileIcon(data.name), 18)}</span><span><strong title="${esc(data.name)}">${esc(data.name)}</strong><small>${esc(metadata(entry))}</small></span><span class="file-preview-actions">${data.mime === "application/pdf" ? `<a class="file-icon-command" href="${esc(downloadUrl)}" target="_blank" rel="noopener" aria-label="Ouvrir le PDF" title="Ouvrir dans le navigateur">${icon("external", 19)}</a>` : ""}${data.mime === "text/plain" ? `<button type="button" class="file-icon-command" data-action="chat-file-copy-text" aria-label="Copier le texte" title="Copier le texte">${icon("copy", 19)}</button>` : ""}<a class="file-icon-command" href="${esc(downloadUrl)}" download="${esc(data.name)}" aria-label="Télécharger ${esc(data.name)}" title="Télécharger">${icon("download", 19)}</a></span></header><div class="file-preview-body">${body}</div></section>`;
    showFile(data.name, preview, {
      back: data.parent,
      status: sizeLabel(data.bytes),
    });
    if (data.mime === "application/pdf") {
      const reader = document.querySelector<HTMLElement>("#chat-pdf-reader"),
        url = downloadUrl;
      if (reader)
        void import("./pdf-reader.js")
          .then(({ mountPdfReader }) => {
            if (
              generation === ticket &&
              reader.isConnected &&
              state.account?.account?.id === account
            )
              disposePdf = mountPdfReader(reader, bytes, url, data.name);
          })
          .catch(() => {
            if (generation === ticket && reader.isConnected)
              reader.innerHTML =
                '<p class="pdf-reader-state" role="alert">Le lecteur intégré est indisponible. Utilise Ouvrir dans le navigateur ou Télécharger.</p>';
          });
    }
  } catch (e) {
    if (
      ticket !== generation ||
      state.session !== originSession ||
      state.account?.account?.id !== account ||
      overlayKind() !== "chat-file"
    )
      return;
    showFile(
      "Fichier inaccessible",
      `<p role="alert">${esc(e instanceof Error ? e.message : "Le fichier ne peut pas être chargé.")}</p><p class="chat-file-path">${esc(path)}</p><button type="button" class="button text" data-action="chat-file-open" data-session="${esc(session)}" data-path="${esc(path)}">Réessayer</button>`,
      { back: "", status: "Lecture impossible" },
    );
  }
}
export async function chatMediaAction(action: string, target: HTMLElement) {
  if (action === "chat-file-explorer") {
    if (state.session) await openFile(state.session, "");
    else await workspaceChooser();
  }
  if (action === "chat-file-workspaces") await workspaceChooser();
  if (action === "chat-file-more-workspaces") await workspaceChooser(true);
  if (action === "chat-file-back")
    await openFile(
      target.dataset.session ?? "",
      target.dataset.path ?? "",
      true,
    );
  if (action === "chat-file-open")
    await openFile(target.dataset.session ?? "", target.dataset.path ?? "");
  if (action === "chat-file-copy-text") await copyChatText(currentText, target);
  if (action === "chat-file-copy")
    await copyChatText(currentPath || ".", target);
  if (action === "chat-image-toggle") {
    const figure = target.closest(".chat-image");
    const hidden = figure?.classList.toggle("collapsed");
    const src = figure?.querySelector("img")?.getAttribute("src");
    if (src) {
      if (hidden) {
        collapsedImages.add(src);
        if (collapsedImages.size > 32)
          collapsedImages.delete(collapsedImages.values().next().value!);
      } else collapsedImages.delete(src);
    }
    const header = figure?.querySelector<HTMLButtonElement>(
      ".chat-image-tools [data-action=chat-image-toggle]",
    );
    if (header) {
      const label = figure?.querySelector("img")?.alt || "Image";
      header.innerHTML = icon(hidden ? "eye" : "close", 16);
      header.setAttribute(
        "aria-label",
        (hidden ? "Afficher " : "Masquer ") + label,
      );
      header.title = hidden ? "Afficher l’image" : "Masquer l’image";
      header.setAttribute("aria-expanded", String(!hidden));
    }
  }
  if (action === "chat-image-open") {
    const img = target.closest(".chat-image")?.querySelector("img");
    if (img) {
      const src = img.src,
        alt = img.alt;
      imageViewer(src, alt);
    }
  }
  if (action === "chat-image-retry") {
    const img = document.querySelector<HTMLImageElement>(
      ".chat-image-stage img",
    );
    if (img) {
      const src = img.src;
      img.removeAttribute("src");
      requestAnimationFrame(() => {
        if (img.isConnected) img.src = src;
      });
    }
  }
  if (action === "chat-image-zoom") {
    const zoom = document
      .querySelector(".chat-image-stage")
      ?.classList.toggle("actual-size");
    target.setAttribute("aria-pressed", String(!!zoom));
    target.textContent = zoom ? "Adapter à l’écran" : "Taille réelle";
  }
}
