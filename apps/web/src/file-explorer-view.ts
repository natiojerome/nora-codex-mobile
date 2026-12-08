import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
export type FileEntry = {
  name: string;
  path: string;
  kind: "directory" | "file";
  bytes?: number;
  modifiedAt?: string;
};
export const sizeLabel = (bytes?: number) =>
  bytes === undefined
    ? ""
    : bytes < 1024
      ? `${bytes} o`
      : bytes < 1048576
        ? `${(bytes / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ko`
        : `${(bytes / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
export function typeLabel(name: string, kind = "file") {
  if (kind === "directory") return "Dossier";
  const ext = name.split(".").at(-1)?.toLowerCase();
  return ["png", "jpg", "jpeg", "webp", "gif", "avif"].includes(ext ?? "")
    ? "Image"
    : ext === "pdf"
      ? "PDF"
      : [
            "txt",
            "md",
            "csv",
            "json",
            "ts",
            "js",
            "py",
            "sh",
            "yaml",
            "yml",
            "log",
          ].includes(ext ?? "")
        ? "Texte"
        : "Fichier";
}
export function fileIcon(name: string, kind = "file") {
  return kind === "directory"
    ? "folder"
    : typeLabel(name) === "Image"
      ? "image"
      : "file";
}
export function metadata(entry: FileEntry) {
  const date = entry.modifiedAt ? new Date(entry.modifiedAt) : null;
  return [
    typeLabel(entry.name, entry.kind),
    sizeLabel(entry.bytes),
    date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("fr-FR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(date)
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function entryRow(entry: FileEntry, session: string) {
  const label =
    entry.kind === "directory" ? "Dossier · " + entry.name : entry.name;
  return `<li data-file-name="${esc(entry.name)}"><button type="button" class="file-entry" data-action="chat-file-open" data-session="${esc(session)}" data-path="${esc(entry.path)}" aria-label="${esc(label)}"><span class="file-entry-icon">${icon(fileIcon(entry.name, entry.kind), 18)}</span><span class="file-entry-copy"><strong title="${esc(entry.name)}">${esc(entry.name)}</strong><small>${esc(metadata(entry))}</small></span>${icon(entry.kind === "directory" ? "chevron" : "eye", 16)}</button></li>`;
}
export function explorerState(title: string, danger = false) {
  return `<div class="file-explorer-state ${danger ? "danger" : ""}">${icon(danger ? "warning" : "folder", 28)}<strong>${esc(title)}</strong></div>`;
}
export function explorerHeader(
  session: string,
  path: string,
  back: string | null,
  busy = false,
) {
  const control = (action: string, label: string, ico: string, attrs = "") =>
    `<button type="button" class="file-icon-command" data-action="${action}" aria-label="${label}" title="${label}" ${attrs}>${icon(ico, 19)}</button>`;
  return `<header class="file-explorer-heading">${control(back === null ? "chat-file-workspaces" : "chat-file-back", "Retour", "back", back === null ? (!session ? "disabled" : "") : `data-session="${esc(session)}" data-path="${esc(back)}"`)}<span class="file-explorer-title">${icon("folder", 19)}<span><strong>Fichiers</strong><small>Lecture seule</small></span></span>${control("chat-file-open", "Actualiser", "refresh", `data-session="${esc(session)}" data-path="${esc(path)}" ${busy || !session ? "disabled" : ""}`)}${control("close-panel", "Fermer", "close")}</header>`;
}
export function explorerBreadcrumbs(
  session: string,
  directory: string,
  name?: string,
) {
  const crumb = (label: string, path: string, separator = true) =>
    `<span>${separator ? icon("chevron", 13) : ""}<button type="button" data-action="chat-file-open" data-session="${esc(session)}" data-path="${esc(path)}" title="${esc(label)}">${esc(label)}</button></span>`;
  let path = "";
  return `<nav class="file-breadcrumb chat-file-breadcrumbs" aria-label="Chemin du dossier"><span><button type="button" data-action="chat-file-workspaces">Dossiers</button></span>${session ? crumb("Dossier", "", true) : ""}${directory
    .split("/")
    .filter(Boolean)
    .map((part) => {
      path += (path ? "/" : "") + part;
      return crumb(part, path);
    })
    .join(
      "",
    )}${name ? `<span>${icon("chevron", 13)}<b title="${esc(name)}">${esc(name)}</b></span>` : ""}</nav>`;
}
export function directoryBody(
  entries: FileEntry[],
  session: string,
  truncated = false,
) {
  return `<div class="file-explorer-tools"><label class="file-search-field">${icon("search", 17)}<input id="chat-file-filter" type="search" placeholder="Filtrer ce dossier" aria-label="Filtrer les fichiers"></label></div><div class="file-entry-list">${truncated ? '<p class="file-explorer-notice">Affichage partiel de ce dossier volumineux.</p>' : ""}<ul class="chat-file-list">${entries.map((e) => entryRow(e, session)).join("")}</ul><div id="chat-file-no-results" ${entries.length ? "hidden" : ""}>${explorerState(entries.length ? "Aucun résultat" : "Dossier vide")}</div></div>`;
}
