import { request, profileHeaders, ApiError, type Mission } from "./api.js";
import { state, type Attachment } from "./state.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { showOverlay, overlayKind } from "./overlays.js";
const maxFile = 50_000_000,
  maxTotal = 200_000_000,
  maxCount = 20,
  chunk = 512_000;
const validId = (s: string) =>
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
export const attachmentSize = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(
    n >= 1_000_000 ? n / 1_000_000 : n / 1000,
  ) + (n >= 1_000_000 ? " Mo" : " Ko");
const endpoint = (session: string) => "/sessions/" + session + "/attachments";
const owner = () => state.account?.account?.id;
export const attachmentUrl = (session: string, id: string, inline = false) =>
  "/ui" +
  endpoint(session) +
  "/" +
  id +
  "/raw?profile=" +
  encodeURIComponent(owner() ?? "") +
  (inline ? "&inline=true" : "");
export async function loadAttachments(session: string) {
  if (!state.account?.persistentAttachments) return;
  const account = owner();
  try {
    const value = await request<{ items: Attachment[] }>(endpoint(session));
    if (owner() === account && state.session === session) {
      state.attachments = value.items.filter((r) => !r.missionId);
      state.attachmentError = "";
    }
  } catch (e) {
    if (owner() === account && state.session === session)
      state.attachmentError = (e as Error).message;
  }
}
export function attachmentPanel() {
  return `<p class="overlay-caption">Tous types de fichiers · 50 Mo par fichier · 20 fichiers / 200 Mo par demande. Les originaux sont conservés dans le workspace.</p><button class="button primary" data-action="choose-file" ${state.attachmentUploading || state.pending ? "disabled" : ""}>${icon("attach", 18)}Ajouter des fichiers</button>${state.attachmentProgress ? `<p role="status" class="attachment-progress">${esc(state.attachmentProgress)}</p>` : ""}${state.attachmentError ? `<p role="alert" class="field-error">${esc(state.attachmentError)}</p>` : ""}${state.attachments.length ? `<div class="attachment-list">${state.attachments.map((r) => `<div class="attachment-row"><span><strong>${esc(r.name)}</strong><small>${attachmentSize(r.size ?? r.bytes ?? 0)} · ${r.reserved ? "Envoi à vérifier" : r.ready ? "Prêt" : "Transfert incomplet"}</small>${r.extraction ? `<small>${esc(r.extraction)}</small>` : ""}</span>${r.ready ? `<button class="iconbutton" data-action="attachment-open" data-file="${esc(r.id)}" data-session="${esc(state.session)}" aria-label="Ouvrir ${esc(r.name)}">${icon("eye", 18)}</button>` : ""}<button class="iconbutton" data-action="remove-file" data-file="${esc(r.id)}" aria-label="Retirer ${esc(r.name)}" ${r.reserved || state.attachmentUploading || state.pending ? "disabled" : ""}>${icon("close", 18)}</button></div>`).join("")}</div>` : '<p class="empty-prompts">Aucun fichier joint à cette demande.</p>'}<p class="hint">Un transfert incomplet se reprend en choisissant à nouveau le même fichier. Les fichiers restent disponibles après rechargement.</p>`;
}
async function post(session: string, body: unknown) {
  for (let attempt = 0; ; attempt++)
    try {
      return await request<{ items: Attachment[] }>(
        endpoint(session),
        "POST",
        body,
      );
    } catch (e) {
      if (
        attempt >= 2 ||
        (e instanceof ApiError && ![429, 503].includes(e.status))
      )
        throw e;
      await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
    }
}
export function chooseAttachments(render: () => void) {
  if (!state.session || state.attachmentUploading || state.pending) return;
  if (!state.account?.persistentAttachments) {
    state.attachmentError =
      "Le dépôt de fichiers n’est pas disponible. Actualise la page après la mise à jour du serveur.";
    render();
    return;
  }
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.onchange = () => {
    void uploadAttachments(Array.from(input.files ?? []), render);
  };
  input.click();
}
export async function uploadAttachments(files: File[], render: () => void) {
  const session = state.session,
    account = owner();
  if (!session || !files.length || state.attachmentUploading) return;
  const current = () => session === state.session && owner() === account;
  const stillOwner = () => {
    if (owner() !== account)
      throw Error("Le profil a changé ; transfert arrêté.");
  };
  state.attachmentError = "";
  state.attachmentUploading = true;
  try {
    if (files.some((f) => f.size > maxFile))
      throw Error("Un fichier dépasse 50 Mo.");
    const partial = state.attachments.filter((r) => !r.ready && !r.reserved);
    const fresh = files.filter(
      (f) => !partial.some((r) => r.name === f.name && r.size === f.size),
    );
    if (
      state.attachments.length + fresh.length > maxCount ||
      state.attachments.reduce((n, r) => n + (r.size ?? r.bytes ?? 0), 0) +
        fresh.reduce((n, f) => n + f.size, 0) >
        maxTotal
    )
      throw Error("Maximum 20 fichiers et 200 Mo par demande.");
    for (const file of files) {
      stillOwner();
      const id =
        partial.find((r) => r.name === file.name && r.size === file.size)?.id ??
        crypto.randomUUID();
      await post(session, {
        action: "begin",
        id,
        name: file.name,
        size: file.size,
      });
      for (let offset = 0; offset < file.size; offset += chunk) {
        stillOwner();
        if (current()) {
          state.attachmentProgress =
            file.name + " · " + Math.floor((100 * offset) / file.size) + " %";
          render();
        }
        const bytes = new Uint8Array(
          await file.slice(offset, offset + chunk).arrayBuffer(),
        );
        let binary = "";
        for (let p = 0; p < bytes.length; p += 8192)
          binary += String.fromCharCode(...bytes.subarray(p, p + 8192));
        stillOwner();
        await post(session, {
          action: "chunk",
          id,
          offset,
          data: btoa(binary),
        });
      }
      stillOwner();
      if (current()) {
        state.attachmentProgress = file.name + " · Préparation…";
        render();
      }
      await post(session, { action: "finish", id });
      if (current()) await loadAttachments(session);
    }
  } catch (e) {
    if (current()) {
      await loadAttachments(session);
      state.attachmentError = (e as Error).message;
    }
  } finally {
    if (owner() === account) {
      state.attachmentUploading = false;
      state.attachmentProgress = "";
      render();
    }
  }
}
export async function removeAttachment(id: string, render: () => void) {
  if (!state.session || state.pending || state.attachmentUploading) return;
  try {
    await post(state.session, { action: "remove", id });
    await loadAttachments(state.session);
  } catch (e) {
    state.attachmentError = (e as Error).message;
    notify(state.attachmentError);
  }
  render();
}
function records(m: Mission): Attachment[] {
  const marker = "\n\n<NORA_ATTACHMENTS_V1>\n",
    start = m.prompt.lastIndexOf(marker);
  if (start < 0) return [];
  try {
    const parsed = JSON.parse(
      m.prompt
        .slice(start + marker.length)
        .split("\n</NORA_ATTACHMENTS_V1>")[0]!,
    );
    return Array.isArray(parsed)
      ? parsed
          .slice(0, 20)
          .filter(
            (r: Attachment) =>
              validId(r.id) &&
              typeof r.size === "number" &&
              Number.isFinite(r.size) &&
              r.size >= 0 &&
              r.size <= maxFile &&
              typeof r.mime === "string" &&
              typeof r.name === "string" &&
              r.name.length <= 240 &&
              typeof r.path === "string" &&
              r.path.startsWith(`attachments/${m.sessionId}/${r.id}/`) &&
              /^original\.[a-z0-9]{1,10}$/.test(r.path.split("/").at(-1) ?? ""),
          )
      : [];
  } catch {
    return [];
  }
}
export function messageAttachments(m: Mission) {
  const items = records(m);
  if (!items.length) return "";
  return `<div class="message-attachments">${items.map((r) => `<section class="message-attachment">${r.mime?.startsWith("image/") ? `<button class="attachment-thumbnail" data-action="attachment-open" data-file="${r.id}" data-session="${m.sessionId}" aria-label="Ouvrir ${esc(r.name)}"><img src="${esc(attachmentUrl(m.sessionId, r.id, true))}" alt="${esc(r.name)}" loading="lazy"></button>` : ""}<div><button class="attachment-name" data-action="attachment-open" data-file="${r.id}" data-session="${m.sessionId}">${icon("attach", 16)}${esc(r.name)}</button><small>${attachmentSize(r.size)}</small><a class="iconbutton" href="${esc(attachmentUrl(m.sessionId, r.id))}" download="${esc(r.name)}" aria-label="Télécharger ${esc(r.name)}">${icon("download", 18)}</a></div></section>`).join("")}</div>`;
}
let dispose: (() => void) | undefined,
  previewGeneration = 0;
document.addEventListener("nora-overlay-change", () => {
  previewGeneration++;
  dispose?.();
  dispose = undefined;
});
export async function openAttachment(session: string, id: string) {
  const account = owner();
  document.dispatchEvent(new Event("nora-overlay-change"));
  showOverlay(
    "chat-file",
    "Pièce jointe",
    '<p role="status">Chargement du fichier…</p>',
  );
  const ticket = previewGeneration;
  const current = () =>
    ticket === previewGeneration &&
    account === owner() &&
    overlayKind() === "chat-file";
  try {
    const { items } = await request<{ items: Attachment[] }>(
      endpoint(session) + "/" + id,
    );
    const r = items.find((r) => r.id === id);
    if (!r?.ready) throw Error("Ce fichier n’est pas disponible.");
    const url = attachmentUrl(session, id);
    const res = await fetch(url, {
      headers: profileHeaders(),
      credentials: "same-origin",
    });
    if (!res.ok) throw Error("Le fichier n’a pas pu être chargé.");
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!current()) return;
    let extractedText: string | undefined;
    if (r.textPath) {
      const extracted = await request<{ kind: string; base64?: string }>(
        "/sessions/" +
          session +
          "/files?path=" +
          encodeURIComponent(r.textPath),
      );
      if (extracted.kind === "file" && extracted.base64)
        extractedText = new TextDecoder().decode(
          Uint8Array.from(atob(extracted.base64), (c) => c.charCodeAt(0)),
        );
      if (!current()) return;
    }
    const blob = URL.createObjectURL(
      new Blob([bytes.buffer], { type: r.mime }),
    );
    dispose = () => URL.revokeObjectURL(blob);
    const body = r.mime?.startsWith("image/")
      ? `<div class="file-media-preview"><img src="${esc(attachmentUrl(session, id, true))}" alt="${esc(r.name)}"></div>`
      : r.mime === "application/pdf"
        ? '<div id="attachment-pdf-reader" class="pdf-reader"></div>'
        : r.textPath ||
            /\.(txt|md|csv|json|ts|js|py|log|yaml|xml)$/i.test(r.name)
          ? `<pre class="file-text-preview"><code>${esc(extractedText ?? new TextDecoder().decode(bytes.subarray(0, 200000)))}</code></pre>`
          : '<p class="file-explorer-notice">Pas d’aperçu pour ce format. Télécharge l’original pour l’ouvrir.</p>';
    showOverlay(
      "chat-file",
      r.name,
      `<section class="file-preview"><div class="file-preview-body">${body}</div></section>${r.extraction ? `<p class="hint">${esc(r.extraction)}</p>` : ""}`,
      {
        footer: `<a class="button soft" href="${esc(blob)}" target="_blank" rel="noopener">Ouvrir</a><a class="button primary" href="${esc(url)}" download="${esc(r.name)}">${icon("download", 18)}Télécharger · ${attachmentSize(r.size)}</a>`,
      },
    );
    if (r.mime === "application/pdf") {
      const { mountPdfReader } = await import("./pdf-reader.js");
      if (!current()) return;
      const cleanup = mountPdfReader(
        document.querySelector<HTMLElement>("#attachment-pdf-reader")!,
        bytes,
        blob,
        r.name,
      );
      dispose = () => {
        cleanup();
        URL.revokeObjectURL(blob);
      };
    }
  } catch (e) {
    if (current())
      showOverlay(
        "chat-file",
        "Pièce jointe",
        `<p role="alert" class="field-error">${esc((e as Error).message)}</p>`,
      );
  }
}
