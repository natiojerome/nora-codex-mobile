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
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
export function notify(message: string) {
  clearTimeout(noticeTimer);
  const box = document.querySelector<HTMLElement>("#notice")!;
  box.textContent = message;
  box.classList.add("visible");
  noticeTimer = setTimeout(() => box.classList.remove("visible"), 5000);
}
