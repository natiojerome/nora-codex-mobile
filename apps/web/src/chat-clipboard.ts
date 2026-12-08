import { showOverlay } from "./overlays.js";
import { esc, icon, notify } from "./ui.js";
const feedback = new WeakMap<
  HTMLElement,
  {
    html: string;
    label: string | null;
    title: string | null;
    timer: ReturnType<typeof setTimeout>;
  }
>();
function restore(button: HTMLElement) {
  const previous = feedback.get(button);
  if (!previous) return;
  clearTimeout(previous.timer);
  if (button.isConnected) {
    button.innerHTML = previous.html;
    for (const [attr, value] of [
      ["aria-label", previous.label],
      ["title", previous.title],
    ] as const) {
      if (value === null) button.removeAttribute(attr);
      else button.setAttribute(attr, value);
    }
  }
  feedback.delete(button);
}
function copied(button: HTMLElement) {
  const previous = feedback.get(button);
  if (previous) clearTimeout(previous.timer);
  const html = previous ? previous.html : button.innerHTML,
    label = previous ? previous.label : button.getAttribute("aria-label"),
    title = previous ? previous.title : button.getAttribute("title");
  button.innerHTML = button.closest(".chat-code-toolbar")
    ? "Copié"
    : icon("check", 14);
  button.setAttribute("aria-label", "Copié");
  button.setAttribute("title", "Copié");
  const timer = setTimeout(() => restore(button), 1500);
  feedback.set(button, { html, label, title, timer });
}
export async function copyChatText(text: string, button?: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text);
    if (button) copied(button);
    notify("Texte copié.");
    return true;
  } catch {
    if (button) restore(button);
    showOverlay(
      "chat-clipboard",
      "Copier le texte",
      `<p>Le navigateur n’a pas autorisé la copie automatique. Le texte est sélectionné : utilise la commande Copier de ton appareil.</p><label class="field"><span>Texte à copier</span><textarea id="chat-copy-manual" rows="8" readonly spellcheck="false">${esc(text)}</textarea></label>`,
    );
    const area =
      document.querySelector<HTMLTextAreaElement>("#chat-copy-manual");
    area?.focus();
    area?.select();
    return false;
  }
}
export function quotedText(node: Node): string {
  const read = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? "";
    if (!(n instanceof Element)) return "";
    if (n.matches("button,.chat-code-toolbar,.chat-table-toolbar")) return "";
    if (n.tagName === "BR") return "\n";
    if (n.tagName === "PRE")
      return (
        (n.querySelector("code")?.textContent ?? n.textContent ?? "").replace(
          /\n$/,
          "",
        ) + "\n\n"
      );
    const text = [...n.childNodes].map(read).join("");
    return (
      text + (/^(P|DIV|BLOCKQUOTE|LI|H[1-6])$/.test(n.tagName) ? "\n\n" : "")
    );
  };
  return read(node)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
