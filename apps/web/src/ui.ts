export const esc = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paths = {
  home: "m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10",
  folder: "M3 6h7l2 3h9v11H3Z",
  activity: "M2 13h5l3-8 4 15 3-7h5",
  menu: "M5 6h14M5 12h14M5 18h14",
  pen: "m5 15 11-11 4 4L9 19l-5 1ZM14 6l4 4",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11v1a6 6 0 0 0 12 0v-1M12 18v4M8 22h8",
  close: "m5 5 14 14M19 5 5 19",
  plus: "M12 4v16M4 12h16",
  layers: "m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5",
  chevron: "m9 5 7 7-7 7",
};
export function icon(name: keyof typeof paths) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
export const statuses: Record<string, string> = {
  queued: "En attente",
  running: "En cours",
  succeeded: "Terminée",
  failed: "Interrompue",
  cancelled: "Annulée",
  needs_reconciliation: "À vérifier",
};
export function notify(message: string) {
  const box = document.querySelector<HTMLElement>("#notice")!;
  box.textContent = message;
  box.classList.add("visible");
  setTimeout(() => box.classList.remove("visible"), 5000);
}
