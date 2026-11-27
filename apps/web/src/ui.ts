export const esc = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export { icon } from "./design-kit.js";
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
