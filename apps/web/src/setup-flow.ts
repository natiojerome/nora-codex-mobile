import { state } from "./state.js";
export interface SetupDraft {
  provider?: string | undefined;
  model?: string | undefined;
  effort?: string | undefined;
  stage?: "providers" | "auth" | "model" | "prefs";
  name?: string | undefined;
  timezone?: string | undefined;
  assistantName?: string | undefined;
  assistantAvatar?: string | undefined;
}
const key = () =>
  state.account?.account?.id ? "nora-setup:" + state.account.account.id : null;
const limits = {
  provider: 30,
  model: 300,
  effort: 50,
  stage: 20,
  name: 70,
  timezone: 100,
  assistantName: 40,
  assistantAvatar: 20,
};
export function setupDraft(): SetupDraft {
  try {
    const id = key();
    if (!id) return {};
    const raw = JSON.parse(sessionStorage.getItem(id) ?? "{}");
    return Object.fromEntries(
      Object.entries(limits).flatMap(([k, max]) =>
        typeof raw[k] === "string" && raw[k].length <= max ? [[k, raw[k]]] : [],
      ),
    );
  } catch {
    return {};
  }
}
export function saveSetupDraft(patch: SetupDraft) {
  const id = key();
  if (!id) return;
  const value = { ...setupDraft(), ...patch };
  const safe = Object.fromEntries(
    Object.entries(limits).flatMap(([k, max]) =>
      typeof value[k as keyof SetupDraft] === "string" &&
      value[k as keyof SetupDraft]!.length <= max
        ? [[k, value[k as keyof SetupDraft]]]
        : [],
    ),
  );
  sessionStorage.setItem(id, JSON.stringify(safe));
}
export function clearSetupDraft() {
  const id = key();
  if (id) sessionStorage.removeItem(id);
}
export function setupProgress(step: number) {
  return (
    '<ol class="setup-progress" aria-label="Configuration en quatre étapes">' +
    ["Compte", "Fournisseur", "Modèle", "Identité"]
      .map(
        (name, index) =>
          "<li " +
          (index + 1 === step ? 'aria-current="step"' : "") +
          ' class="' +
          (index + 1 <= step ? "done" : "") +
          '"><span>' +
          (index + 1) +
          "</span><small>" +
          name +
          "</small></li>",
      )
      .join("") +
    "</ol>"
  );
}
export function setupInput(target: HTMLElement) {
  if (!target.closest("#engine-preferences-form")) return;
  const el = target as HTMLInputElement;
  if (
    ["name", "timezone", "assistantName", "assistantAvatar"].includes(el.name)
  )
    saveSetupDraft({ [el.name]: el.value });
}

export function setupContent(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const button = template.content.querySelector<HTMLButtonElement>(
    "form.account-form>.button.primary,form.engine-form>.button.primary",
  );
  let footer = "";
  if (button) {
    const form = button.closest("form")!;
    button.setAttribute("form", form.id);
    footer = '<footer class="setup-footer">' + button.outerHTML + "</footer>";
    button.remove();
  }
  return { body: template.innerHTML, footer };
}
