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
export function imageMarkup(src: string, alt: string) {
  return `<figure class="chat-image ${collapsedImages.has(src) ? "collapsed" : ""} ${failedImages.has(src) ? "has-error" : ""}"><div class="chat-image-tools"><span>${esc(alt || "Image")}</span><button type="button" class="button text" data-action="chat-image-toggle" aria-expanded="${!collapsedImages.has(src)}">${collapsedImages.has(src) ? "Afficher" : "Réduire"}</button><button type="button" class="button text" data-action="chat-image-open">Agrandir</button></div><img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer"><p class="chat-image-error" role="status">Image indisponible. Ouvre-la pour réessayer.</p></figure>`;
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
function fileTools(parent: string | null) {
  return `<div class="chat-media-tools">${parent !== null ? `<button type="button" class="button text" data-action="chat-file-open" data-session="${esc(currentSession)}" data-path="${esc(parent)}">Dossier parent</button>` : ""}<button type="button" class="button text" data-action="chat-file-copy">Copier le chemin</button></div>`;
}
async function openFile(session: string, path: string) {
  if (!session || session !== state.session) return;
  release();
  currentSession = session;
  currentPath = path;
  showOverlay("chat-file", "Fichiers", '<p role="status">Chargement…</p>');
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
      state.session !== session ||
      state.account?.account?.id !== account ||
      overlayKind() !== "chat-file"
    )
      return;
    currentPath = data.path;
    if (data.kind === "directory") {
      showOverlay(
        "chat-file",
        data.path || "Dossier de la conversation",
        `<ul class="chat-file-list">${data.entries.map((e) => `<li>${fileControl(e.path, (e.kind === "directory" ? "Dossier · " : "") + e.name, session)}</li>`).join("")}</ul>${!data.entries.length ? "<p>Ce dossier est vide.</p>" : ""}${data.truncated ? "<p>Ce dossier est volumineux : affichage partiel, limité à 500 entrées.</p>" : ""}`,
        { toolbar: fileTools(data.parent) },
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
    showOverlay(
      "chat-file",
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
      state.session !== session ||
      state.account?.account?.id !== account ||
      overlayKind() !== "chat-file"
    )
      return;
    showOverlay(
      "chat-file",
      "Fichier inaccessible",
      `<p role="alert">${esc(e instanceof Error ? e.message : "Le fichier ne peut pas être chargé.")}</p><p class="chat-file-path">${esc(path)}</p><button type="button" class="button text" data-action="chat-file-open" data-session="${esc(session)}" data-path="${esc(path)}">Réessayer</button>`,
      { toolbar: fileTools("") },
    );
  }
}
export async function chatMediaAction(action: string, target: HTMLElement) {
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
