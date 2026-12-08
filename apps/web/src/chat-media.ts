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
      entries: { name: string; path: string; kind: string }[];
      truncated: boolean;
    }
  | {
      kind: "file";
      path: string;
      parent: string;
      name: string;
      mime: string;
      bytes: number;
      base64: string;
    };
const previewRetries = new WeakMap<HTMLImageElement, number>();
const collapsedImages = new Set<string>();
const failedImages = new Set<string>();
let currentText = "";
let generation = 0,
  downloadUrl = "",
  currentPath = "",
  currentSession = "";
function release() {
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
    label = alt || "Image";
  const image = `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer">`;
  return `<figure class="chat-image ${hidden ? "collapsed" : ""} ${failedImages.has(src) ? "has-error" : ""}"><div class="chat-image-tools"><span>${esc(label)}</span>${file ? `<a class="button text" href="${esc(rawFileUrl(file.session, file.path, true))}" download="${esc(file.path.split("/").at(-1) || "image")}">Télécharger</a>` : ""}<button type="button" class="button text" data-action="chat-image-toggle" aria-expanded="${!hidden}">${hidden ? "Afficher" : "Réduire"}</button><button type="button" class="button text" data-action="chat-image-open">Agrandir</button></div>${file ? `<button type="button" class="chat-image-preview" data-action="chat-file-open" data-session="${esc(file.session)}" data-path="${esc(file.path)}" aria-label="Ouvrir ${esc(label)} dans les fichiers">${image}</button>` : image}<p class="chat-image-error" role="status">Image indisponible. Ouvre-la pour réessayer.</p></figure>`;
}
function showFile(
  title: string,
  body: string,
  options: Parameters<typeof showOverlay>[3] = {},
) {
  showOverlay("chat-file", title, body, options);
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
function fileTools(parent: string | null, directory = parent ?? "") {
  const crumbs = [{ label: "Dossier", path: "" }];
  let path = "";
  for (const part of directory.split("/").filter(Boolean)) {
    path += (path ? "/" : "") + part;
    crumbs.push({ label: part, path });
  }
  return `<nav class="chat-file-breadcrumbs" aria-label="Chemin du dossier"><button type="button" class="button text" data-action="chat-file-workspaces">Dossiers</button>${crumbs.map((c) => fileControl(c.path, c.label, currentSession)).join('<span aria-hidden="true">/</span>')}</nav><div class="chat-media-tools"><small>Lecture seule</small>${parent !== null ? fileControl(parent, "Dossier parent", currentSession) : ""}${fileControl(currentPath, "Actualiser", currentSession)}<button type="button" class="button text" data-action="chat-file-copy">Copier le chemin</button></div>`;
}
let workspaceAfter: string | null = null;
const workspaceChoices = new Map<string, { id: string; label: string }>();
async function workspaceChooser(more = false) {
  release();
  if (!more) {
    workspaceChoices.clear();
    workspaceAfter = null;
  }
  showFile("Fichiers", '<p role="status">Chargement des dossiers…</p>');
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
      `<h3>Dossiers des conversations</h3><ul class="chat-file-list">${[...workspaceChoices.values()].map((s) => `<li>${fileControl("", s.label, s.id)}</li>`).join("")}</ul>${!workspaceChoices.size ? "<p>Aucun dossier de conversation disponible.</p>" : ""}${workspaceAfter ? '<button type="button" class="button text" data-action="chat-file-more-workspaces">Charger la suite</button>' : ""}<p>Lecture seule · les dossiers accessibles à ce profil.</p>`,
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
});
async function openFile(session: string, path: string) {
  if (!session) return;
  const originSession = state.session;
  release();
  currentSession = session;
  currentPath = path;
  showFile("Fichiers", '<p role="status">Chargement…</p>');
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
    if (data.kind === "directory") {
      showFile(
        "Fichiers",
        `<label class="field chat-file-filter"><span>Filtrer ce dossier</span><input id="chat-file-filter" type="search" placeholder="Nom du fichier ou du dossier"></label><ul class="chat-file-list">${data.entries.map((e) => `<li data-file-name="${esc(e.name)}">${fileControl(e.path, (e.kind === "directory" ? "Dossier · " : "") + e.name, session)}</li>`).join("")}</ul><p id="chat-file-no-results" role="status" hidden>Aucun résultat dans ce dossier.</p>${!data.entries.length ? "<p>Ce dossier est vide.</p>" : ""}${data.truncated ? "<p>Ce dossier est volumineux : affichage partiel, limité à 500 entrées.</p>" : ""}`,
        { toolbar: fileTools(data.parent, data.path) },
      );
      return;
    }
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    downloadUrl = URL.createObjectURL(new Blob([bytes], { type: data.mime }));
    const image = data.mime.startsWith("image/");
    currentText =
      data.mime === "text/plain" ? new TextDecoder().decode(bytes) : "";
    const content = image
      ? imageMarkup(`data:${data.mime};base64,${data.base64}`, data.name)
      : data.mime === "text/plain"
        ? `<pre class="chat-file-text">${esc(new TextDecoder().decode(bytes.subarray(0, 200000)))}</pre>${bytes.length > 200000 ? "<p>Aperçu limité à 200 ko ; le téléchargement contient le fichier complet.</p>" : ""}`
        : `<p>${data.mime === "application/pdf" ? "Ce PDF s’ouvre dans le lecteur de ton navigateur." : "Télécharge ce fichier pour l’ouvrir dans une application compatible."}</p>`;
    showFile(
      data.name,
      `<p class="chat-file-path">${esc(data.path)} · ${data.bytes} octets</p>${content}`,
      {
        toolbar: fileTools(data.parent),
        footer: `${data.mime === "text/plain" ? `<button type="button" class="button text" data-action="chat-file-copy-text">Copier le texte</button>` : ""}${data.mime === "application/pdf" ? `<a class="button text" href="${esc(downloadUrl)}" target="_blank" rel="noopener">Ouvrir le PDF</a>` : ""}<a class="button primary" href="${esc(downloadUrl)}" download="${esc(data.name)}">Télécharger</a>`,
      },
    );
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
      { toolbar: fileTools("") },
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
    target.textContent = hidden ? "Afficher" : "Réduire";
    target.setAttribute("aria-expanded", String(!hidden));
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
