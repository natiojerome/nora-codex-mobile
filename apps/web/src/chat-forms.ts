import { sendSlot } from "./pending-send.js";
import { renderChatContent, chatFormRequests } from "./chat-content.js";
import {
  responseMarker,
  validateChatAnswers,
  type ChatForm,
} from "./chat-form-schema.js";
import { state } from "./state.js";
import { esc } from "./ui.js";
import type { Mission } from "./api.js";
const drafts = new Map<string, Record<string, string[]>>(),
  errors = new Map<string, string>();
const key = (m: Mission, f: ChatForm) =>
  `${state.account?.account?.id}:${m.sessionId}:${m.id}:${f.requestId}`;
export function resetChatForms() {
  drafts.clear();
  errors.clear();
}
function formHTML(m: Mission, f: ChatForm, index: number) {
  const marker = responseMarker(m.id, f.requestId),
    k = key(m, f),
    answers =
      drafts.get(k) ?? (Object.create(null) as Record<string, string[]>);
  const sent = state.missions.some(
    (other) => other.sessionId === m.sessionId && other.prompt.includes(marker),
  );
  const later = state.missions.some(
    (other) => other.sessionId === m.sessionId && other.createdAt > m.createdAt,
  );
  let uncertain = false;
  try {
    const p = JSON.parse(
      sessionStorage.getItem(sendSlot(m.sessionId)) ?? "null",
    );
    uncertain = !!p?.payload?.prompt?.includes(marker);
  } catch {}
  if (sent || later)
    return `<section class="chat-form resolved" role="status"><strong>${esc(f.title)}</strong><p>${sent ? "Réponse envoyée" : "Poursuivi dans le chat"}</p></section>`;
  if (uncertain)
    return `<section class="chat-form"><strong>${esc(f.title)}</strong><p>Envoi à vérifier. Tes réponses sont conservées.</p><button type="button" class="button primary" data-action="verify-send">Vérifier l’envoi</button></section>`;
  const disabled =
    state.pending || m.status !== "succeeded" || m.sessionId !== state.session;
  const quick = f.questions.length === 1 && f.questions[0]?.type === "single";
  return `<form class="chat-form" id="chat-form-${esc(m.id)}-${index}" data-chat-form data-mission="${esc(m.id)}" data-request="${esc(f.requestId)}" novalidate><h3>${esc(f.title)}</h3>${f.description ? `<p>${esc(f.description)}</p>` : ""}<fieldset ${disabled ? "disabled" : ""}>${f.questions.map((q) => `<fieldset class="chat-question"><legend>${esc(q.label)}${q.required ? "" : " (facultatif)"}</legend>${q.description ? `<p>${esc(q.description)}</p>` : ""}${q.type === "text" ? `<label class="field"><span class="sr-only">${esc(q.label)}</span><input type="text" name="${q.id}" value="${esc(answers[q.id]?.[0] ?? "")}" maxlength="${q.maxLength}" placeholder="${esc(q.placeholder)}" ${q.required ? "required" : ""}></label>` : `<div class="chat-options">${q.options.map((o) => (quick ? `<button class="button soft" type="submit" name="choice" value="${o.id}"><strong>${esc(o.label)}</strong>${o.description ? `<small>${esc(o.description)}</small>` : ""}</button>` : `<label class="chat-option"><input type="${q.type === "single" ? "radio" : "checkbox"}" name="${q.id}" value="${o.id}" ${answers[q.id]?.includes(o.id) ? "checked" : ""}><span><strong>${esc(o.label)}</strong>${o.description ? `<small>${esc(o.description)}</small>` : ""}</span></label>`)).join("")}</div>`}</fieldset>`).join("")}${!quick ? `<button type="submit" class="button primary">${esc(f.submitLabel)}</button>` : ""}</fieldset><p class="chat-form-error" role="alert">${esc(errors.get(k) ?? "")}</p>${disabled ? '<p class="hint">Réponse disponible à la fin de la demande.</p>' : ""}</form>`;
}
export function renderChatMessage(m: Mission, text: string) {
  return renderChatContent(text, (f, i) => formHTML(m, f, i), m.sessionId);
}
function sourceForm(
  node: HTMLFormElement,
): { mission: Mission; form: ChatForm } | null {
  const mission = state.missions.find(
    (m) => m.id === node.dataset.mission && m.sessionId === state.session,
  );
  if (!mission?.result) return null;
  for (const form of chatFormRequests(mission.result)) {
    if (form.requestId === node.dataset.request) return { mission, form };
  }
  return null;
}
function values(node: HTMLFormElement, f: ChatForm) {
  const data = new FormData(node);
  return Object.fromEntries(
    f.questions.map((q) => [q.id, data.getAll(q.id).map(String)]),
  );
}
export function chatFormInput(target: HTMLElement) {
  const node = target.closest<HTMLFormElement>("form[data-chat-form]");
  if (!node) return;
  const source = sourceForm(node);
  if (source)
    drafts.set(key(source.mission, source.form), values(node, source.form));
}
export async function submitChatForm(
  node: HTMLFormElement,
  submitter: HTMLElement | null,
  render: () => void,
  send: (text: string, displayText: string, key: string) => Promise<unknown>,
) {
  const source = sourceForm(node);
  if (!source || state.pending || source.mission.status !== "succeeded") return;
  const { mission, form } = source;
  if (
    state.missions.some(
      (m) =>
        m.sessionId === mission.sessionId &&
        (m.prompt.includes(responseMarker(mission.id, form.requestId)) ||
          m.createdAt > mission.createdAt),
    )
  )
    return;
  const owner = state.account?.account?.id,
    k = key(mission, form),
    answers = values(node, form);
  if (
    form.questions.length === 1 &&
    form.questions[0]?.type === "single" &&
    submitter instanceof HTMLButtonElement &&
    submitter.name === "choice"
  )
    answers[form.questions[0].id] = [submitter.value];
  drafts.set(k, answers);
  const invalid = validateChatAnswers(form, answers);
  if (invalid) {
    errors.set(k, invalid);
    render();
    return;
  }
  errors.delete(k);
  const display =
    `Réponse à « ${form.title} »\n` +
    form.questions
      .map(
        (q) =>
          `${q.label} : ${(answers[q.id] ?? []).map((v) => (q.type === "text" ? v : (q.options.find((o) => o.id === v)?.label ?? v))).join(", ") || "Non renseigné"}`,
      )
      .join("\n");
  const marker = responseMarker(mission.id, form.requestId);
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k)),
  );
  hash[6] = (hash[6]! & 15) | 64;
  hash[8] = (hash[8]! & 63) | 128;
  const hex = [...hash.slice(0, 16)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  const idempotencyKey = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  // Recheck after hashing: another click or navigation may have changed the context.
  if (
    state.pending ||
    state.session !== mission.sessionId ||
    state.account?.account?.id !== owner
  )
    return;
  try {
    await send(marker + "\n" + display, display, idempotencyKey);
    if (
      owner === state.account?.account?.id &&
      !state.missions.some(
        (m) => m.sessionId === mission.sessionId && m.prompt.includes(marker),
      )
    )
      errors.set(
        k,
        "L’envoi n’est pas confirmé. Vérifie la connexion ou l’envoi précédent.",
      );
  } catch {
    errors.set(k, "L’envoi n’est pas confirmé. Tes réponses sont conservées.");
  }
  if (
    owner === state.account?.account?.id &&
    state.session === mission.sessionId
  )
    render();
}
