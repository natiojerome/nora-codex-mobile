import {
  outstanding,
  pendingSession,
  sendSlot,
  type PendingSend,
} from "./pending-send.js";
export { pendingSession };
import { continueWork } from "./continuation.js";
import { executionAttempts } from "./execution.js";
import { clearSettingsDraft } from "./settings.js";
import { refreshPage } from "./page-toolbar.js";
import {
  chooseAttachments,
  removeAttachment,
  openAttachment,
} from "./attachments.js";
import { copyChatText } from "./chat-clipboard.js";
import {
  pendingProfileChanges,
  forgetPendingChange,
  hydrateStore,
  reloadProfileLists,
} from "./store.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { stopVoice, voice } from "./voice.js";
import {
  selection,
  bindSelection,
  merge,
  loadHistory,
  loadSessions,
  renameConversation,
  details,
  rememberConversation,
  confirmBackgroundDraft,
  readSession,
} from "./conversations.js";
import { resetData, prepareDataRoute } from "./remote-data.js";
import { isNewSession, bindNewSession } from "./store.js";
import { loadEngine, resetEngine } from "./engine-setup.js";
import { resetAccountFlow, sessionState } from "./account.js";
import { request, ApiError, type Mission, type Page } from "./api.js";
import { state, type Capabilities, type Event } from "./state.js";
import { go, route, backToPrompts } from "./router.js";
import {
  preferences,
  title,
  savePreferences,
  prompts,
  savePrompt,
  removePrompt,
  rename,
  archive,
  restore,
} from "./store.js";
import { esc, notify } from "./ui.js";

const archiveChanges = new Set<string>();
function pendingText(op: Record<string, unknown>) {
  const prompt = op.prompt as { name?: unknown; body?: unknown } | undefined;
  if (prompt && typeof prompt.body === "string")
    return {
      title:
        typeof prompt.name === "string" ? "Prompt · " + prompt.name : "Prompt",
      text: prompt.body,
    };
  const patch = op.patch as Record<string, unknown> | undefined;
  if (patch)
    return {
      title: "Préférences",
      text: [
        typeof patch.name === "string" ? "Nom : " + patch.name : "",
        patch.scale
          ? "Taille du texte : " +
            (patch.scale === "large" ? "grande" : "normale")
          : "",
        typeof patch.reduceMotion === "boolean"
          ? "Animations : " + (patch.reduceMotion ? "réduites" : "normales")
          : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  return {
    title:
      op.type === "import"
        ? "Import depuis cet appareil"
        : "Archivage des conversations",
    text: "Modification conservée, en attente de vérification.",
  };
}
export function panel(title: string, html: string) {
  showOverlay("action", title, html);
}
export function closePanel() {
  closeOverlay();
}
let metadataAt = 0;
let refreshing:
  { account: typeof state.account; promise: Promise<void> } | undefined;
export function refresh(): Promise<void> {
  if (!state.authenticated) return Promise.resolve();
  if (refreshing?.account === state.account) return refreshing.promise;
  const account = state.account;
  const promise = refreshState().finally(() => {
    if (refreshing?.promise === promise) refreshing = undefined;
  });
  refreshing = { account, promise };
  return promise;
}
async function refreshState() {
  if (!state.authenticated) return;
  const owner = state.account?.account?.id;
  const metadata = !state.capabilities || Date.now() - metadataAt > 60000;
  if (metadata) {
    await loadEngine();
    metadataAt = Date.now();
  }
  if (!state.authenticated || owner !== state.account?.account?.id) return;
  const result = await Promise.allSettled([
    request<Page>("/missions"),
    metadata
      ? request<Capabilities>("/capabilities")
      : Promise.resolve(state.capabilities!),
    state.session && !isNewSession(state.session)
      ? loadHistory(state.session)
      : Promise.resolve(),
  ]);
  if (!state.authenticated || owner !== state.account?.account?.id) return;
  const missions = result[0],
    caps = result[1];
  if (missions.status === "fulfilled") {
    merge(missions.value.items);
    if (state.activityOwner !== (owner ?? "") || !state.activityPaged) {
      state.activityOwner = owner ?? "";
      state.activityIds.clear();
      state.activityPaged = false;
      state.nextAfter = missions.value.nextAfter;
    }
    missions.value.items.forEach((m) => state.activityIds.add(m.id));
    state.error = "";
  } else {
    state.error =
      missions.reason instanceof Error
        ? missions.reason.message
        : String(missions.reason);
    throw missions.reason;
  }
  if (caps.status === "fulfilled") state.capabilities = caps.value;
}

export async function journal() {
  const id = route().mission ?? state.selectedMission;
  if (!id || !state.authenticated) return;
  const page = await request<{ items: Event[] }>("/missions/" + id + "/events");
  if (id === (route().mission ?? state.selectedMission))
    state.events = page.items;
}
export async function send(
  render: () => void,
  verifiedRetry = false,
  response?: { text: string; displayText: string; key: string },
  retryKey?: string,
) {
  const outgoingDraft = response?.text ?? state.draft;
  if (
    state.pending ||
    route().design ||
    voice.opening ||
    voice.listening ||
    voice.processing
  )
    return;
  if (!state.authenticated) {
    panel(
      "Connexion",
      "<p>Ouvre ton lien personnel dans ce navigateur pour envoyer une demande.</p>",
    );
    return;
  }
  if (!navigator.onLine) {
    notify("Tu es hors ligne. Le brouillon est conservé.");
    return;
  }
  const slot = sendSlot();
  let previous = outstanding();
  const checking = !!previous;
  if (
    previous &&
    (previous.draft !== outgoingDraft ||
      ((previous.localSession ?? previous.payload.sessionId) &&
        (previous.localSession ?? previous.payload.sessionId) !==
          state.session)) &&
    !verifiedRetry &&
    !retryKey
  ) {
    panel(
      "Vérifier l’envoi précédent",
      `<p>Le résultat de l’envoi précédent n’est pas confirmé. Le vérifier avec la même clé évite un doublon.</p><p>${esc(previous.draft.slice(0, 200))}</p><button class="button primary" data-action="verify-send">Vérifier cet envoi</button>`,
    );
    return;
  }
  if (!previous) {
    if (!outgoingDraft.trim() && (response || !state.attachments.length))
      return;
    const active = prompts().filter(
      (p) =>
        p.usage === "active" &&
        p.active &&
        (p.scope !== "conversation" || p.sessionId === state.session),
    );
    const prefix = active.length
      ? "Prompts actifs choisis par l’utilisateur :\n" +
        active.map((p) => p.body).join("\n\n") +
        "\n\nDemande :\n"
      : "";
    if (
      !response &&
      (state.attachmentUploading || state.attachments.some((f) => !f.ready))
    ) {
      notify("Attends la fin du transfert ou retire les fichiers incomplets.");
      return;
    }
    if (!response && state.attachments.some((f) => f.reserved)) {
      notify(
        "Un envoi précédent utilisant ces fichiers doit être vérifié avant de continuer.",
      );
      return;
    }
    const startingSession = state.session,
      startingDraft = state.draft;
    if (startingSession && !details.has(startingSession))
      await readSession(startingSession);
    if (state.session !== startingSession || state.draft !== startingDraft)
      return;
    const context = state.session ? details.get(state.session) : undefined;
    if (state.session && !context)
      throw Error("Le contexte de cette conversation est indisponible.");
    const requestText =
      outgoingDraft.trim() ||
      (state.attachments.length === 1 ? "Pièce jointe" : "Pièces jointes");
    const payload: PendingSend["payload"] = {
      workspace: context?.workspace ?? "demo",
      prompt: prefix + requestText,
      ...(!response && state.attachments.length
        ? { attachmentIds: state.attachments.map((f) => f.id) }
        : {}),
      displayPrompt: response?.displayText ?? requestText,
      ...(selection() ? { engine: selection()! } : {}),
      maxAttempts: executionAttempts(),
      ...(state.session && !isNewSession(state.session)
        ? { sessionId: state.session }
        : {}),
    };
    if (new TextEncoder().encode(JSON.stringify(payload)).length > 700000) {
      notify(
        "Le contenu est trop volumineux. Retire des fichiers ou raccourcis les Prompts.",
      );
      return;
    }
    previous = {
      key: response?.key ?? crypto.randomUUID(),
      draft: outgoingDraft,
      payload,
      ...(state.session ? { localSession: state.session } : {}),
    };
    sessionStorage.setItem(sendSlot(), JSON.stringify(previous));
  }
  const pending = previous;
  const origin =
    pending.localSession ?? pending.payload.sessionId ?? state.session;
  const profileAtSend = state.account?.account?.id;
  const viewAtSend = location.pathname + location.search;
  const dialogAtSend =
    document.querySelector<HTMLDialogElement>("dialog[open]");
  const dialogHeadAtSend = dialogAtSend?.firstElementChild;
  state.pending = true;
  render();
  try {
    let saved: Mission | undefined;
    if (checking) {
      const receipt = await request<{ status: string; mission?: Mission }>(
        "/receipt",
        "GET",
        undefined,
        pending.key,
      );
      if (
        receipt.status === "accepted" &&
        receipt.mission?.id &&
        (!pending.payload.sessionId ||
          receipt.mission.sessionId === pending.payload.sessionId)
      ) {
        saved = receipt.mission;
      } else if (
        receipt.status === "unknown" &&
        verifiedRetry &&
        state.session === origin
      ) {
        panel(
          "Envoi non confirmé",
          `<p>Aucun reçu trouvé. Tu peux reprendre la demande avec sa clé d’origine.</p><p>${esc(pending.draft.slice(0, 200))}</p><button class="button primary" data-action="retry-receipt" data-key="${pending.key}">Réessayer cet envoi</button>`,
        );
        return;
      } else if (
        receipt.status !== "unknown" ||
        state.session !== origin ||
        !retryKey ||
        retryKey !== pending.key
      ) {
        panel(
          "Envoi à vérifier",
          `<p>${receipt.status === "processing" ? "L’envoi est encore en cours." : "L’envoi reste à confirmer."}</p><button class="button primary" data-action="verify-send">Vérifier cet envoi</button>`,
        );
        return;
      }
    }
    const mission =
      saved && !pending.payload.attachmentIds?.length
        ? saved
        : await request<Mission>(
            "/missions",
            "POST",
            pending.payload,
            pending.key,
          );
    if (origin) {
      bindSelection(origin, mission.sessionId);
      bindNewSession(origin, mission.sessionId);
    }
    if (!pending.payload.sessionId && !title(mission.sessionId))
      rename(mission.sessionId, pending.draft.slice(0, 80));
    const stillHere = state.session === origin;
    if (stillHere) {
      rememberConversation(mission.sessionId);
      state.session = mission.sessionId;
      state.selectedMission = mission.id;
    }
    merge([mission]);
    if (origin && !stillHere) confirmBackgroundDraft(origin, pending.draft);
    if (stillHere && state.draft === pending.draft) {
      state.draft = "";
      sessionStorage.removeItem("nora-draft");
      sessionStorage.removeItem("nora-draft:" + mission.sessionId);
      state.attachments = [];
    }
    sessionStorage.removeItem(slot);
    void loadSessions().catch(() => {});
    const currentDialog =
      document.querySelector<HTMLDialogElement>("dialog[open]");
    const sameDialog =
      !currentDialog ||
      (currentDialog === dialogAtSend &&
        currentDialog.firstElementChild === dialogHeadAtSend);
    if (
      stillHere &&
      viewAtSend === location.pathname + location.search &&
      sameDialog
    ) {
      closePanel();
      go("S021", { session: mission.sessionId, mission: mission.id });
    } else notify("Envoi confirmé dans sa conversation d’origine.");
  } catch (e) {
    let answeredElsewhere = false;
    if (
      e instanceof ApiError &&
      e.status === 409 &&
      origin &&
      state.session === origin &&
      state.account?.account?.id === profileAtSend
    ) {
      const marker = pending.payload.prompt.match(
        /<!-- nora-interaction-response:[a-f0-9-]{36}:[A-Za-z0-9_-]{1,80} -->/i,
      )?.[0];
      if (marker) {
        try {
          await loadHistory(origin);
          if (
            state.account?.account?.id === profileAtSend &&
            state.missions.some(
              (m) => m.sessionId === origin && m.prompt.includes(marker),
            )
          ) {
            if (outstanding()?.key === pending.key)
              sessionStorage.removeItem(slot);
            answeredElsewhere = true;
          }
        } catch {
          /* An uncertain conflict still keeps its original receipt. */
        }
      }
    }
    if (
      !checking &&
      e instanceof ApiError &&
      state.account?.account?.id === profileAtSend &&
      ([400, 413, 415, 422].includes(e.status) ||
        (e.status === 409 &&
          e.code === "CONFLICT" &&
          !pending.payload.prompt.includes("<!-- nora-interaction-response:")))
    ) {
      sessionStorage.removeItem(slot);
      if (origin && origin === state.session && e.status === 409) {
        details.delete(origin);
        await readSession(origin).catch(() => {});
      }
    }
    if (
      e instanceof ApiError &&
      e.status === 401 &&
      e.code === "UNAUTHENTICATED"
    ) {
      state.authenticated = false;
      state.missions = [];
      state.events = [];
    }
    notify(
      answeredElsewhere
        ? "Une réponse à ce formulaire est déjà enregistrée dans ce fil."
        : (e as Error).message,
    );
  } finally {
    state.pending = false;
    render();
  }
}
function download(session?: string) {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          version: 1,
          exportedAt: new Date().toISOString(),
          scope: session
            ? "Messages chargés de cette conversation"
            : "Demandes actuellement chargées",
          missions: session
            ? state.missions.filter((m) => m.sessionId === session)
            : state.missions,
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nora-demandes.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
export async function perform(
  name: string,
  el: HTMLElement,
  render: () => void,
) {
  const id =
    el.dataset.mission ??
    el.closest<HTMLElement>("[data-mission]")?.dataset.mission ??
    route().mission ??
    state.selectedMission;
  const m = state.missions.find((x) => x.id === id);
  switch (name) {
    case "back":
      if (history.state?.nora) history.back();
      else go("S003");
      return;
    case "close-panel":
      closePanel();
      return;
    case "connection":
      if (state.account?.accountRequired) {
        go("S001");
        return;
      }
      panel(
        "Connexion",
        "<p>Ouvre ton lien personnel d’accès dans ce navigateur. La page de connexion ne donne pas accès aux données privées.</p><p>Le lien est temporaire et à usage unique. Une session ouverte reste privée.</p>",
      );
      return;
    case "refresh":
      await refreshPage(name, refresh, render);
      return;
    case "prompts-refresh":
      await refreshPage(name, reloadProfileLists, render);
      return;
    case "journal-refresh":
      await refreshPage(name, journal, render);
      return;
    case "conversations-refresh":
      await refreshPage(
        name,
        async () => {
          const current = route();
          await Promise.all([
            reloadProfileLists(),
            loadSessions(false, current.trash),
            prepareDataRoute(current, render, true),
          ]);
        },
        render,
      );
      return;
    case "conversation-more":
      if (state.session) {
        await loadHistory(state.session, true);
        render();
      }
      return;
    case "sessions-more":
      await loadSessions(true, route().trash);
      render();
      return;
    case "load-more":
      if (state.nextAfter) {
        const p = await request<Page>("/missions?after=" + state.nextAfter);
        merge(p.items);
        state.activityPaged = true;
        p.items.forEach((m) => state.activityIds.add(m.id));
        state.nextAfter = p.nextAfter;
        render();
      }
      return;
    case "copy":
      if (m) {
        const text =
          el.dataset.who === "user"
            ? (m.displayPrompt ?? m.prompt)
            : (m.result ?? "");
        await copyChatText(text, el);
      }
      return;
    case "continue-work":
      if (m) await continueWork(m.id, render);
      return;
    case "retry":
      if (!m) return;
      if (["failed", "cancelled", "needs_reconciliation"].includes(m.status)) {
        await continueWork(m.id, render);
        return;
      }
      stopVoice();
      render();
      if (["running", "queued", "needs_reconciliation"].includes(m.status)) {
        notify(
          m.status === "needs_reconciliation"
            ? "Vérifie l’issue de cette demande avant de la relancer."
            : "Cette demande est encore en cours.",
        );
        return;
      }
      state.selectedMission = m.id;
      panel(
        "Relancer cette demande ?",
        `<p>Une nouvelle demande sera ajoutée dans cette conversation. Le résultat précédent restera conservé.</p><p>${esc(m.prompt.slice(0, 240))}</p><button class="button primary" data-action="retry-confirm" data-mission="${m.id}">Relancer</button>`,
      );
      return;
    case "retry-confirm":
      if (outstanding()) {
        panel(
          "Un envoi reste à vérifier",
          '<p>Vérifie l’envoi précédent avant de créer une nouvelle tentative.</p><button class="button primary" data-action="verify-send">Vérifier cet envoi</button>',
        );
        return;
      }
      if (m) {
        closePanel();
        state.draft = m.displayPrompt ?? m.prompt;
        state.session = m.sessionId;
        sessionStorage.setItem(
          sendSlot(),
          JSON.stringify({
            key: crypto.randomUUID(),
            draft: m.displayPrompt ?? m.prompt,
            payload: {
              workspace: m.workspace,
              prompt: m.prompt,
              displayPrompt: m.displayPrompt ?? m.prompt,
              ...(selection() ? { engine: selection()! } : {}),
              maxAttempts: executionAttempts(),
              sessionId: m.sessionId,
            },
          }),
        );
        sessionStorage.setItem("nora-draft", state.draft);
        go("S021", { session: m.sessionId });
        const retry = outstanding();
        if (retry) await send(render, false, undefined, retry.key);
      }
      return;
    case "retry-receipt":
      if (el.dataset.key === outstanding()?.key)
        await send(render, false, undefined, el.dataset.key);
      return;
    case "verify-send":
      await send(render, true);
      return;
    case "cancel":
      if (m) {
        state.selectedMission = m.id;
        panel(
          "Arrêter la demande ?",
          `<p>L’arrêt sera demandé au moteur ; le résultat déjà enregistré reste conservé.</p><button class="button primary" data-action="cancel-confirm" data-mission="${m.id}">Demander l’arrêt</button>`,
        );
      }
      return;
    case "cancel-confirm":
      if (m) {
        await request("/missions/" + m.id + "/cancel", "POST");
        closePanel();
        await refresh();
        render();
      }
      return;
    case "choose-file":
      chooseAttachments(render);
      return;
    case "remove-file":
      if (el.dataset.file) await removeAttachment(el.dataset.file, render);
      return;
    case "attachment-open":
      if (el.dataset.file && el.dataset.session)
        await openAttachment(el.dataset.session, el.dataset.file);
      return;
    case "insert-prompt": {
      const p = prompts().find((x) => x.id === el.dataset.prompt);
      if (p) {
        if (!route().session) {
          state.globalDraft =
            (state.globalDraft ? state.globalDraft + "\n\n" : "") + p.body;
          sessionStorage.setItem("nora-global-draft", state.globalDraft);
          closePanel();
          go("S122", { session: "" });
        } else {
          state.draft = (state.draft ? state.draft + "\n\n" : "") + p.body;
          sessionStorage.setItem("nora-draft", state.draft);
          sessionStorage.setItem("nora-draft:" + route().session, state.draft);
          closePanel();
          go("S021", { session: route().session });
        }
        notify("Prompt inséré. Rien n’a été envoyé.");
      }
      return;
    }
    case "prompt-tab":
      state.promptTab = el.dataset.tab === "active" ? "active" : "insert";
      render();
      return;
    case "profile-pending":
      panel(
        "Modifications en attente",
        "<p>Ces brouillons sont conservés sur cet appareil. Rien ne remplacera automatiquement une version modifiée ailleurs.</p>" +
          pendingProfileChanges()
            .map(
              (p) =>
                '<section class="card"><h3>' +
                esc(pendingText(p.operation).title) +
                '</h3><pre style="white-space:pre-wrap;overflow-wrap:anywhere">' +
                esc(pendingText(p.operation).text) +
                '</pre><button class="button text" data-action="profile-discard" data-operation="' +
                esc(p.id) +
                '">Retirer ce brouillon local</button></section>',
            )
            .join("") +
          '<button class="button primary" data-action="profile-retry">Vérifier et réessayer</button>',
      );
      return;
    case "profile-retry":
      await hydrateStore(true);
      closePanel();
      render();
      notify(
        pendingProfileChanges().length
          ? "Certaines modifications restent en conflit."
          : "Modifications du profil vérifiées.",
      );
      return;
    case "profile-discard":
      panel(
        "Retirer le brouillon",
        '<p>Retirer cette modification conservée sur cet appareil ? Les données déjà enregistrées sur le serveur sont conservées.</p><button class="button primary danger" data-action="profile-discard-confirm" data-operation="' +
          esc(el.dataset.operation ?? "") +
          '">Retirer le brouillon local</button>',
      );
      return;
    case "profile-discard-confirm":
      forgetPendingChange(el.dataset.operation ?? "");
      closePanel();
      render();
      notify("Brouillon local retiré.");
      return;
    case "toggle-prompt": {
      const p = prompts().find((x) => x.id === el.dataset.prompt);
      if (p) {
        await savePrompt({ ...p, active: !p.active });
        render();
      }
      return;
    }
    case "delete-prompt":
      if (el.dataset.prompt) {
        await removePrompt(
          el.dataset.prompt,
          Number(
            el.closest("form")?.dataset.revision ??
              prompts().find((p) => p.id === el.dataset.prompt)?.revision ??
              0,
          ),
        );
        closePanel();
        backToPrompts();
        notify("Prompt supprimé de ton profil.");
      }
      return;
    case "rename":
      if (state.session)
        showOverlay(
          "rename",
          "Renommer la conversation",
          `<form id="rename-form" data-session="${esc(state.session)}"><label class="field"><span>Titre</span><input name="title" maxlength="120" required value="${esc(details.get(state.session)?.title ?? title(state.session) ?? "")}"></label><button class="button primary">Enregistrer</button></form>`,
        );
      else notify("Ouvre une conversation pour la renommer.");
      return;
    case "show-archives":
      state.showArchived = !state.showArchived;
      go("S019", { archives: state.showArchived ? "true" : "", trash: "" });
      return;
    case "restore-conversation":
    case "unarchive":
    case "archive": {
      const session = el.dataset.session ?? state.session,
        owner = state.account?.account?.id,
        key = owner + ":" + session;
      if (!session || archiveChanges.has(key)) return;
      archiveChanges.add(key);
      try {
        if (name === "archive") await archive(session);
        else await restore(session);
        if (owner !== state.account?.account?.id) return;
        if (route().id === "S019") await loadSessions(false, route().trash);
        render();
        notify(
          name === "archive"
            ? "Conversation archivée. Tu peux la désarchiver ici ou dans Archives."
            : "Conversation désarchivée.",
        );
      } finally {
        archiveChanges.delete(key);
      }
      return;
    }
    case "export-conversation":
      if (state.session) download(state.session);
      return;
    case "export":
      download();
      return;
    case "logout":
      stopVoice();
      await request("/logout", "POST");
      resetAccountFlow();
      resetEngine();
      resetData();
      state.engine = null;
      await sessionState();
      state.authenticated = false;
      state.missions = [];
      state.events = [];
      state.attachments = [];
      state.session = undefined;
      state.capabilities = null;
      state.draft = "";
      sessionStorage.removeItem("nora-draft");
      for (const k of Object.keys(sessionStorage))
        if (k.startsWith("nora-pending-send")) sessionStorage.removeItem(k);
      closePanel();
      go("S003");
      render();
      return;
    default:
      notify("Cette action n’est pas disponible.");
  }
}
const savingForms = new WeakSet<HTMLFormElement>();
export async function submitForm(form: HTMLFormElement, render: () => void) {
  if (savingForms.has(form)) return;
  savingForms.add(form);
  const buttons = Array.from(form.elements).filter(
    (element): element is HTMLButtonElement =>
      element instanceof HTMLButtonElement && element.type === "submit",
  );
  const previous = buttons.map((button) => button.disabled);
  for (const button of buttons) button.disabled = true;
  form.setAttribute("aria-busy", "true");
  form.querySelector("[data-prompt-error]")?.remove();
  try {
    await saveForm(form, render);
  } catch (e) {
    if (form.id === "prompt-form" && form.isConnected) {
      const feedback = document.createElement("p");
      feedback.className = "field-error";
      feedback.dataset.promptError = "";
      feedback.setAttribute("role", "alert");
      feedback.textContent =
        e instanceof Error
          ? e.message
          : "Le prompt n’a pas pu être enregistré.";
      form.prepend(feedback);
    }
    throw e;
  } finally {
    savingForms.delete(form);
    form.removeAttribute("aria-busy");
    buttons.forEach((button, index) => {
      if (button.isConnected) button.disabled = previous[index]!;
    });
  }
}
async function saveForm(form: HTMLFormElement, render: () => void) {
  const data = new FormData(form);
  if (form.id === "prompt-form") {
    if (prompts().length >= 100 && !form.dataset.prompt)
      throw Error("La bibliothèque du profil est limitée à 100 prompts.");
    const name = String(data.get("name") ?? "").trim(),
      body = String(data.get("body") ?? "").trim();
    if (!name || !body) throw Error("Un nom et un contenu sont nécessaires.");
    const scope =
      data.get("scope") === "conversation" ? "conversation" : "personal";
    const previous = prompts().find((p) => p.id === form.dataset.prompt);
    const scopedSession =
      scope === "conversation"
        ? previous?.scope === "conversation"
          ? previous.sessionId
          : route().session
        : undefined;
    if (scope === "conversation" && !scopedSession)
      throw Error("Ouvre une conversation pour cette portée.");
    if (!form.dataset.prompt) form.dataset.prompt = crypto.randomUUID();
    await savePrompt(
      {
        id: form.dataset.prompt,
        name: name.slice(0, 120),
        body: body.slice(0, 16000),
        usage: data.get("usage") === "active" ? "active" : "insert",
        scope,
        sessionId: scopedSession,
        active: data.get("usage") === "active",
        updatedAt: new Date().toISOString(),
      },
      Number(form.dataset.revision ?? 0),
    );
    state.promptTab = data.get("usage") === "active" ? "active" : "insert";
    notify("Prompt enregistré dans ton profil.");
    closePanel();
    backToPrompts();
  } else if (form.id === "preferences-form") {
    await savePreferences({
      ...preferences(),
      assistantName: String(
        data.get("assistantName") ?? preferences().assistantName,
      ).trim(),
      assistantAvatar: String(
        data.get("assistantAvatar") ?? preferences().assistantAvatar,
      ) as ReturnType<typeof preferences>["assistantAvatar"],
      name: String(data.get("name") ?? "Toi")
        .trim()
        .slice(0, 70),
      scale: data.get("scale") === "large" ? "large" : "normal",
      reduceMotion: data.get("reduceMotion") === "on",
    });
    clearSettingsDraft();
    notify("Préférences enregistrées.");
    render();
  } else if (form.id === "rename-form" && state.session) {
    const session = form.dataset.session;
    const name = String(data.get("title") ?? "").trim();
    if (!session || !name) {
      notify("Saisis un titre pour cette conversation.");
      return;
    }
    const button = document.querySelector<HTMLButtonElement>(
      '[form="rename-form"]',
    );
    if (button) {
      button.disabled = true;
      button.textContent = "Enregistrement…";
    }
    try {
      await renameConversation(session, name);
      rename(session, name);
      if (
        overlayKind() === "rename" &&
        document.querySelector("#rename-form") === form
      )
        closePanel();
      if (state.session === session && ["S116", "S128"].includes(route().id))
        go("S021", { session });
      else render();
      notify("Titre de la conversation enregistré.");
    } finally {
      if (button?.isConnected) {
        button.disabled = false;
        button.textContent = "Enregistrer";
      }
    }
  }
}
