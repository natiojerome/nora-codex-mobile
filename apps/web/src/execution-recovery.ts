import { request, type Mission } from "./api.js";
import { merge } from "./conversations.js";
import { href } from "./router.js";
import { showOverlay, closeOverlay } from "./overlays.js";
import { esc, notify } from "./ui.js";
export async function openExecutionRecovery(id: string) {
  const origin = location.pathname + location.search;
  const mission = await request<Mission>("/missions/" + id);
  merge([mission]);
  if (origin !== location.pathname + location.search) return;
  if (mission.status !== "needs_reconciliation" || !mission.version)
    throw Error(
      "Cette demande n’attend plus de vérification. Actualise son état.",
    );
  const receipt = "nora-reconcile:" + id + ":" + mission.version;
  const key = sessionStorage.getItem(receipt) ?? crypto.randomUUID();
  sessionStorage.setItem(receipt, key);
  showOverlay(
    "execution-recovery",
    "Vérifier les actions",
    `<form id="execution-recovery-form" data-mission="${id}" data-version="${mission.version}" data-key="${key}"><p class="overlay-caption">Cette demande a pu modifier des fichiers avant son interruption. Vérifie ses actions avant de libérer les prochaines demandes.</p><p>${esc((mission.displayPrompt ?? mission.prompt).slice(0, 240))}</p><a class="route-row" href="${href("S040", { mission: id })}">Ouvrir le journal</a><label class="checkrow"><input type="checkbox" name="verified" required>J’ai vérifié les effets de cette demande.</label><p class="form-error" role="alert"></p><button class="button primary">Clore sans relancer</button></form>`,
  );
}
export async function submitExecutionRecovery(
  form: HTMLFormElement,
  render: () => void,
) {
  if (new FormData(form).get("verified") !== "on") return;
  const button = document.querySelector<HTMLButtonElement>(
    '[form="execution-recovery-form"]',
  );
  if (!button || button.disabled) return;
  button.disabled = true;
  button.textContent = "Clôture…";
  try {
    const mission = await request<Mission>(
      "/missions/" + form.dataset.mission + "/reconcile",
      "POST",
      { expectedVersion: Number(form.dataset.version), effectsVerified: true },
      form.dataset.key,
    );
    merge([mission]);
    sessionStorage.removeItem(
      "nora-reconcile:" + form.dataset.mission + ":" + form.dataset.version,
    );
    if (form.isConnected) {
      closeOverlay();
      render();
    }
    notify("Demande clôturée. Aucun nouvel essai n’a été lancé.");
  } catch (error) {
    const message = form.querySelector(".form-error");
    if (message) message.textContent = (error as Error).message;
    button.disabled = false;
    button.textContent = "Vérifier la clôture";
  }
}
