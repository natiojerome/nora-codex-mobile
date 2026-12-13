import {
  chatMediaAction,
  fileControl,
  localFilePath,
  imageMarkup,
  rawFileUrl,
} from "./chat-media.js";
import { marked } from "./vendor/marked.js";
import purify from "./vendor/purify.js";
import { esc, icon } from "./ui.js";
import { copyChatText, quotedText } from "./chat-clipboard.js";
import { showOverlay } from "./overlays.js";
import { parseChatForm, type ChatForm } from "./chat-form-schema.js";
marked.use({
  renderer: { checkbox: ({ checked }) => (checked ? "☑ " : "☐ ") },
});
const cache = new Map<string, string>();
function cleanMarkdown(source: string) {
  const cached = cache.get(source);
  if (cached !== undefined) return cached;
  const html = purify.sanitize(
    marked.parse(source, { async: false, gfm: true, breaks: true }),
    {
      ALLOWED_TAGS: [
        "p",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "strong",
        "em",
        "del",
        "ul",
        "ol",
        "li",
        "blockquote",
        "pre",
        "code",
        "a",
        "img",
        "table",
        "thead",
        "tbody",
        "tr",
        "th",
        "td",
        "br",
        "hr",
      ],
      ALLOWED_ATTR: ["href", "src", "alt", "title", "class", "start"],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    },
  );
  cache.set(source, html);
  if (cache.size > 32) cache.delete(cache.keys().next().value!);
  return html;
}
function safeUrl(value: string, image = false): string | null {
  try {
    if (!value.trim()) return null;
    if (
      image &&
      /^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(
        value,
      )
    )
      return value;
    const u = new URL(value, location.origin);
    if (!/^https?:$/.test(u.protocol) && !(u.protocol === "mailto:" && !image))
      return null;
    if (image && u.origin !== location.origin) return null;
    // Local filesystem paths have no file-serving port in this product yet.
    if (
      u.origin === location.origin &&
      /^\/(projects|srv|root|tmp|home)\//.test(u.pathname)
    )
      return null;
    return u.href;
  } catch {
    return null;
  }
}
export function renderChatContent(
  source: string,
  formRenderer?: (form: ChatForm, index: number) => string,
  session?: string,
) {
  const template = document.createElement("template");
  template.innerHTML = cleanMarkdown(source);
  for (const el of template.content.querySelectorAll("[class]")) {
    if (el.tagName !== "CODE") el.removeAttribute("class");
    else
      el.className = [...el.classList]
        .filter((c) => /^language-[a-zA-Z0-9_-]+$/.test(c))
        .join(" ");
  }
  for (const a of template.content.querySelectorAll("a")) {
    if (a.querySelector("img")) {
      a.replaceWith(...a.childNodes);
      continue;
    }
    const path = localFilePath(a.getAttribute("href") ?? "");
    if (path !== null) {
      const wrapper = document.createElement("span");
      wrapper.innerHTML = fileControl(path, a.textContent ?? path, session);
      a.replaceWith(wrapper);
      continue;
    }
    const url = safeUrl(a.getAttribute("href") ?? "");
    if (!url) {
      a.replaceWith(
        document.createTextNode(
          a.textContent + " (" + (a.getAttribute("href") ?? "") + ")",
        ),
      );
      continue;
    }
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  for (const img of template.content.querySelectorAll("img")) {
    const link = img.closest("a");
    if (link) link.replaceWith(...link.childNodes);
    const raw = img.getAttribute("src") ?? "",
      src = localFilePath(raw) !== null ? null : safeUrl(raw, true);
    if (src) {
      const wrapper = document.createElement("span");
      wrapper.innerHTML = imageMarkup(src, img.alt);
      img.replaceWith(wrapper);
    } else if (localFilePath(raw) !== null) {
      const wrapper = document.createElement("span"),
        path = localFilePath(raw)!;
      wrapper.innerHTML = session
        ? imageMarkup(rawFileUrl(session, path), img.alt, { session, path })
        : fileControl(path, img.alt || raw);
      img.replaceWith(wrapper);
    } else {
      const a = document.createElement("a"),
        url = safeUrl(raw);
      if (url) {
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = img.alt || "Ouvrir l’image";
        img.replaceWith(a);
      } else
        img.replaceWith(
          document.createTextNode(img.alt || "Image non disponible"),
        );
    }
  }
  let formIndex = 0;
  for (const pre of template.content.querySelectorAll("pre")) {
    const code = pre.querySelector("code"),
      text = code?.textContent ?? pre.textContent ?? "";
    const form = code?.classList.contains("language-nora-ui")
      ? parseChatForm(text)
      : null;
    const wrap = document.createElement("div");
    if (form) {
      wrap.innerHTML = formRenderer
        ? formRenderer(form, formIndex++)
        : `<section class="chat-form resolved"><h3>${esc(form.title)}</h3><p>Formulaire d’historique · lecture seule</p>${form.questions.map((q) => `<div><strong>${esc(q.label)}</strong>${q.options.length ? `<ul>${q.options.map((o) => `<li>${esc(o.label)}</li>`).join("")}</ul>` : ""}</div>`).join("")}</section>`;
      pre.replaceWith(wrap);
      continue;
    }
    wrap.className = "chat-code";
    const head = document.createElement("div");
    head.className = "chat-code-toolbar";
    const lang =
      [...(code?.classList ?? [])]
        .find((c) => c.startsWith("language-"))
        ?.slice(9) ?? "";
    const label = ["", "text", "txt", "plain", "plaintext"].includes(lang)
      ? "Texte à copier"
      : [
            "bash",
            "sh",
            "shell",
            "zsh",
            "fish",
            "powershell",
            "ps1",
            "cmd",
            "bat",
          ].includes(lang)
        ? `Commande · ${lang}`
        : lang;
    if (["text", "txt", "plain", "plaintext"].includes(lang))
      wrap.classList.add("chat-copy-text");
    head.innerHTML = `<span>${esc(label)}</span><button type="button" class="button text" data-action="chat-copy-code">Copier</button>`;
    pre.replaceWith(wrap);
    wrap.append(head, pre);
  }
  for (const code of template.content.querySelectorAll("code")) {
    if (code.closest("pre,a,button") || !code.textContent) continue;
    const wrap = document.createElement("span");
    wrap.className = "chat-inline-code";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-inline-copy";
    button.dataset.action = "chat-copy-inline";
    button.setAttribute("aria-label", "Copier ce texte");
    button.title = "Copier ce texte";
    button.innerHTML = icon("copy", 14);
    code.replaceWith(wrap);
    wrap.append(code, button);
  }
  // Inner quotes are wrapped first so the outer content keeps its original order.
  for (const quote of [
    ...template.content.querySelectorAll("blockquote"),
  ].reverse()) {
    const content = document.createElement("div");
    content.className = "chat-quote-content";
    content.append(...quote.childNodes);
    quote.append(content);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-quote-copy";
    button.dataset.action = "chat-copy-quote";
    button.setAttribute("aria-label", "Copier ce passage");
    button.title = "Copier ce passage";
    button.innerHTML = icon("copy", 14);
    quote.prepend(button);
  }
  for (const table of template.content.querySelectorAll("table")) {
    const wrap = document.createElement("section");
    wrap.className = "chat-table";
    const rows = table.querySelectorAll("tbody tr").length,
      cols = table.querySelectorAll("thead th").length;
    const scroll = document.createElement("div");
    scroll.className = "chat-table-scroll";
    scroll.tabIndex = 0;
    scroll.setAttribute("role", "region");
    scroll.setAttribute("aria-label", "Tableau défilant");
    wrap.innerHTML = `<div class="chat-table-toolbar"><span>${rows} ligne(s) · ${cols} colonne(s)</span><span class="chat-table-actions"><button type="button" class="chat-table-copy" data-action="chat-copy-table" aria-label="Copier le tableau" title="Copier le tableau">${icon("copy", 14)}</button><button type="button" class="button text" data-action="chat-table-open">${matchMedia("(max-width: 470px)").matches ? "Voir en fiches" : "Agrandir"}</button></span></div>`;
    table.replaceWith(wrap);
    scroll.append(table);
    wrap.append(scroll);
  }
  return `<div class="chat-rich">${template.innerHTML}</div>`;
}
let enlarged = "",
  tableMode = "table";
function tableViewer() {
  const t = document.createElement("template");
  t.innerHTML = enlarged;
  const headers = [...t.content.querySelectorAll("thead th")].map(
    (n) => n.textContent ?? "",
  );
  const rows = [...t.content.querySelectorAll("tbody tr")];
  const cards = rows
    .map(
      (r, i) =>
        `<article class="chat-table-card"><h3>Ligne ${i + 1}</h3><dl>${[...r.querySelectorAll("td")].map((c, j) => `<div><dt>${esc(headers[j] || "Colonne " + (j + 1))}</dt><dd>${c.innerHTML}</dd></div>`).join("")}</dl></article>`,
    )
    .join("");
  showOverlay(
    "chat-table",
    "Tableau",
    tableMode === "cards"
      ? `<div class="chat-rich chat-table-cards">${cards}</div>`
      : `<div class="chat-rich chat-table-scroll" tabindex="0">${enlarged}</div>`,
    {
      toolbar: `<div class="chat-table-viewer-tools"><div class="segment" role="group" aria-label="Affichage du tableau"><button type="button" data-action="chat-table-mode" data-mode="table" class="${tableMode === "table" ? "selected" : ""}" aria-pressed="${tableMode === "table"}">Tableau</button><button type="button" data-action="chat-table-mode" data-mode="cards" class="${tableMode === "cards" ? "selected" : ""}" aria-pressed="${tableMode === "cards"}">Cartes</button></div><button type="button" class="chat-table-copy" data-action="chat-copy-table" aria-label="Copier le tableau" title="Copier le tableau">${icon("copy", 14)}</button></div>`,
    },
  );
}
export async function chatContentAction(action: string, target: HTMLElement) {
  if (action.startsWith("chat-image-") || action.startsWith("chat-file-"))
    return chatMediaAction(action, target);
  if (action === "chat-copy-code") {
    const value = target
      .closest(".chat-code")
      ?.querySelector("code")?.textContent;
    if (value !== undefined && value !== null)
      await copyChatText(value.replace(/\n$/, ""), target);
    return;
  }
  if (action === "chat-copy-inline") {
    const value = target
      .closest(".chat-inline-code")
      ?.querySelector("code")?.textContent;
    if (value !== undefined && value !== null)
      await copyChatText(value, target);
    return;
  }
  if (action === "chat-copy-quote") {
    const content = target
      .closest("blockquote")
      ?.querySelector(":scope > .chat-quote-content");
    if (content) await copyChatText(quotedText(content), target);
    return;
  }
  if (action === "chat-copy-table") {
    const source = target.closest(".chat-table")?.querySelector("table");
    const template = document.createElement("template");
    template.innerHTML = enlarged;
    const table = source ?? template.content.querySelector("table");
    if (table) {
      const text = [...table.querySelectorAll("tr")]
        .map((row) =>
          [...row.querySelectorAll("th,td")]
            .map((cell) =>
              quotedText(cell).replace(/\t/g, " ").replace(/\r?\n/g, " "),
            )
            .join("\t"),
        )
        .join("\n");
      await copyChatText(text, target);
    }
    return;
  }
  if (action === "chat-table-open") {
    enlarged =
      target.closest(".chat-table")?.querySelector("table")?.outerHTML ?? "";
    tableMode = matchMedia("(max-width:679px)").matches ? "cards" : "table";
    if (enlarged) tableViewer();
  }
  if (
    action === "chat-table-mode" &&
    ["cards", "table"].includes(target.dataset.mode ?? "")
  ) {
    tableMode = target.dataset.mode!;
    tableViewer();
  }
}

export function chatFormRequests(source: string): ChatForm[] {
  // Use exactly the same sanitized code nodes as the renderer, including nested fences.
  const template = document.createElement("template");
  template.innerHTML = cleanMarkdown(source);
  return [...template.content.querySelectorAll("pre code.language-nora-ui")]
    .map((code) => parseChatForm(code.textContent ?? ""))
    .filter((form): form is ChatForm => form !== null);
}

export function chatSpeechText(source: string): string {
  const template = document.createElement("template");
  template.innerHTML = renderChatContent(source);
  template.content.querySelectorAll(".markdown-image-shell").forEach((card) => {
    const alt = card.querySelector("img")?.alt;
    card.replaceWith(
      document.createTextNode(alt ? " Image : " + alt + ". " : " Image. "),
    );
  });
  template.content
    .querySelectorAll(".chat-code")
    .forEach((n) =>
      n.replaceWith(
        document.createTextNode(
          " Bloc de texte ou de code disponible dans le message. ",
        ),
      ),
    );
  template.content
    .querySelectorAll(
      "button,.chat-code-toolbar,.chat-table-toolbar,.chat-image-tools,.chat-image-error",
    )
    .forEach((n) => n.remove());
  template.content
    .querySelectorAll("img")
    .forEach((n) =>
      n.replaceWith(
        document.createTextNode(
          n.alt ? " Image : " + n.alt + ". " : " Image. ",
        ),
      ),
    );
  template.content
    .querySelectorAll("th,td")
    .forEach((n) => n.append(document.createTextNode(" ; ")));
  template.content
    .querySelectorAll("p,li,h1,h2,h3,h4,h5,h6,tr,br")
    .forEach((n) => n.append(document.createTextNode("\n")));
  return (template.content.textContent ?? "")
    .replace(/Formulaire d’historique · lecture seule/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n/g, "\n")
    .trim();
}
