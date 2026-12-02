export const esc = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export { icon } from "./design-kit.js";
export const statuses: Record<string, string> = {
  pending: "En attente",
  skipped: "Ignorée",
  blocked: "Bloquée",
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
  const dialog = document.querySelector<HTMLDialogElement>("#settings");
  let box = document.querySelector<HTMLElement>("#notice")!;
  if (dialog?.open) {
    let feedback = dialog.querySelector<HTMLElement>(".overlay-feedback");
    if (!feedback) {
      feedback = document.createElement("div");
      feedback.className = "overlay-feedback";
      feedback.setAttribute("role", "status");
      dialog.insertBefore(
        feedback,
        dialog.querySelector(".overlay-body") ?? dialog.children[1] ?? null,
      );
    }
    box = feedback;
  }

  if (box.id === "notice") {
    const footer = document
      .querySelector(".app.actual > .footer")
      ?.getBoundingClientRect();
    box.style.bottom =
      Math.max(16, footer ? window.innerHeight - footer.top + 8 : 16) + "px";
  }
  box.textContent = message;
  box.classList.add("visible");
  noticeTimer = setTimeout(() => {
    if (box.classList.contains("overlay-feedback")) box.remove();
    else box.classList.remove("visible");
  }, 5000);
}
