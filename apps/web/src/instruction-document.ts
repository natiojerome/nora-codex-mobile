import { esc, notify } from "./ui.js";
export function instructionDocument(text: string, label = "Instructions") {
  return `<section class="instruction-document"><div class="instruction-document-heading"><h3>${esc(label)}</h3><button type="button" class="button text" data-action="instruction-copy" aria-label="Copier ${esc(label.toLocaleLowerCase("fr"))}">Copier</button></div><pre class="instruction-document-content"><code>${esc(text)}</code></pre></section>`;
}
export async function copyInstruction(target: HTMLElement) {
  const text = target
    .closest(".instruction-document")
    ?.querySelector("pre")?.textContent;
  if (text === undefined || text === null) return;
  try {
    await navigator.clipboard.writeText(text);
    notify("Instructions copiées.");
  } catch {
    notify("Copie indisponible. Tu peux sélectionner le texte.");
  }
}
