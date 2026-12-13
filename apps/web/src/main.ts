import { chooseHistoryWindow } from "./history-window.js";
import { prepareOverview, resetOverview } from "./overview.js";
import { durableWorkAction } from "./durable-work.js";
import { revisionFor } from "./revision.js";
import { submitSkillContent } from "./skill-content-editor.js";
import { copyInstruction } from "./instruction-document.js";
import {
  preparePrivateValues,
  resetPrivateValues,
  privateValuesAction,
  privateValuesSubmit,
} from "./secondary-pages.js";
import {
  prepareWallets,
  resetWallets,
  walletsAction,
  walletsSubmit,
} from "./secondary-pages.js";
import {
  prepareLibrary,
  libraryAction,
  renderLibrary,
  resetLibrary,
  initLibrary,
} from "./library.js";
import {
  captureSettingsDraft,
  syncSettingsFocus,
  initSettingsNavigation,
} from "./settings.js";
import { prepareNotificationSettingsPage } from "./notifications.js";
import { loadAttachments } from "./attachments.js";
import { chatContentAction } from "./chat-content.js";
import { chatFormInput, submitChatForm, resetChatForms } from "./chat-forms.js";
import {
  openPrimaryAgent,
  closePrimaryAgent,
  renderPrimaryAgent,
  primaryAgentAction,
  primaryAgentChild,
  resumePrimaryAgent,
  submitPrimaryAgent,
} from "./primary-agent.js";
import { setupInput } from "./setup-flow.js";
import { assistantName, assistantLabel } from "./assistant.js";
import {
  prepareRemoteMcp,
  resetRemoteMcp,
  closeRemoteMcp,
  renderRemoteMcp,
  remoteMcpAction,
  remoteMcpInput,
  remoteMcpToggle,
  submitRemoteMcp,
} from "./remote-mcp.js";
import { prepareTools, resetTools, toolsAction, filterTools } from "./tools.js";
import {
  initConversationRecovery,
  resetConversationRecovery,
} from "./conversation-recovery.js";
import { initSelectSheets } from "./select-sheet.js";
import {
  prepareNotifications,
  renderNotifications,
  notificationAction,
  notificationInput,
  closeNotifications,
  resetNotifications,
  rememberNotificationIntent,
  resumeNotificationIntent,
} from "./notifications.js";
rememberNotificationIntent();
import {
  prepareWebhooks,
  renderWebhooks,
  webhookAction,
  webhookInput,
  closeWebhooks,
  resetWebhooks,
} from "./webhooks.js";
import { hooksMode, selectWebhookTab } from "./event-rules.js";
import {
  rulesMode,
  prepareEventRules,
  renderEventRules,
  eventRuleAction,
  eventRuleInput,
  closeEventRules,
  resetEventRules,
} from "./event-rules.js";
import {
  prepareAutomations,
  renderAutomations,
  automationAction,
  automationInput,
  closeAutomations,
  resetAutomations,
} from "./automations.js";
import {
  usageAction,
  renderUsage,
  refreshTelemetry,
  closeUsage,
  resetUsage,
} from "./usage.js";
import {
  teamModelAction,
  teamModelChange,
  filterTeamModels,
  renderTeamModel,
  closeTeamModel,
} from "./team-model.js";
import {
  prepareDevTeam,
  renderDevTeam,
  filterDevTeam,
  setTeamFilter,
  devTeamAction,
  closeDevTeam,
  resetDevTeam,
} from "./dev-team.js";
import {
  delegationAction,
  pollDelegation,
  renderDelegation,
  closeDelegation,
} from "./delegation.js";
import {
  resumeAction,
  renderResume,
  closeResume,
} from "./conversation-import.js";
import { refreshStore } from "./store.js";
import {
  connectionAction,
  submitConnection,
  renderConnections,
  closeConnections,
} from "./connections.js";
import {
  openConversationTrash,
  closeConversationTrash,
  renderConversationTrash,
  submitConversationTrash,
  toggleConversationTrash,
  restoreConversation,
} from "./conversation-trash.js";
import {
  openConversationProject,
  searchConversationProjects,
  selectConversationProject,
  conversationProjectAction,
  submitConversationProject,
} from "./conversation-project.js";
import { promptRouteIds } from "./route-paths.js";
import { filterPrompts, applyPromptFilter } from "./prompts.js";
import {
  openExecutionRecovery,
  submitExecutionRecovery,
} from "./execution-recovery.js";
import { closeOverlay, overlayKind } from "./overlays.js";
import {
  loadExecution,
  openExecution,
  closeExecution,
  resetExecution,
  renderExecution,
  submitExecution,
} from "./execution.js";
import {
  sharedPublicationAction,
  renderSharedPublication,
  closeSharedPublication,
} from "./shared-publication.js";
import {
  prepareMemory,
  memoryAction,
  memoryInput,
  renderMemoryDialog,
  submitMemory,
  closeMemory,
  resetMemory,
} from "./memory.js";
import {
  preparePersonas,
  resetPersonas,
  renderPersonaEditor,
  personaInput,
  personaAction,
  submitPersona,
  closePersonaEditor,
} from "./personas.js";
import {
  submitSkillEditor,
  skillEditorInput,
  skillEditorFiles,
  renderSkillEditor,
  resetSkillEditor,
} from "./skills-editor.js";
import {
  reloadSkills,
  prepareSkills,
  skillsAction,
  filterSkills,
  resetSkills,
} from "./skills.js";
import {
  syncComposer,
  quickPrompts,
  insertQuickPrompt,
  filterQuickPrompts,
} from "./composer.js";
import { initViewport } from "./viewport.js";
import {
  openNavigation,
  closeNavigation,
  syncNavigation,
  initNavigation,
} from "./navigation.js";
import {
  dataAction,
  resetData,
  submitData,
  prepareDataRoute,
  pollConversationSync,
  renderDataOverlay,
  closeDataOverlay,
} from "./remote-data.js";
import { isNewSession } from "./store.js";
import {
  enginePage,
  engineAction,
  submitEngine,
  pollEngine,
  changeEngineModel,
  prepareEngineRoute,
  filterEngineCatalog,
  renderProviderOverlay,
  closeProviderOverlay,
  connectProvider,
} from "./engine-setup.js";
import {
  onboarding,
  sessionState,
  accountAction,
  submitAccount,
} from "./account.js";
import { loadCatalog, screenById, catalog } from "./catalog.js";
import {
  route,
  go,
  goBack,
  backToPrompts,
  closePrompts,
  href,
  normalizeLocation,
  initRouter,
} from "./router.js";
import { state } from "./state.js";
import { actual, renderPageOverlay, closePageOverlay } from "./pages.js";
import {
  perform,
  submitForm,
  send,
  refresh,
  journal,
  pendingSession,
} from "./actions.js";
import { request, ApiError, bindRequestProfile } from "./api.js";
import { preferences } from "./store.js";
import { notify, esc } from "./ui.js";
import { applyHtml as patchHtml } from "./dom.js";
import {
  modelAction,
  filterPicker,
  saveConversationModel,
  openModels,
} from "./models.js";
import { toggleVoice, readMessage, stopVoice } from "./voice.js";
import {
  conversations,
  historyErrors,
  progressErrors,
  hasPendingProgress,
  resetConversationReads,
  details,
  switchDraft,
  loadHistory,
  loadSessions,
  loadProgress,
  readSession,
  createConversation,
  selectConversationList,
  lastConversation,
  rememberConversation,
  progress,
} from "./conversations.js";
const root = document.querySelector<HTMLDivElement>("#app")!;
let renderedRoute = "";
const readingPositions = new Map<string, number>();
const viewKey = () => {
  const r = route();
  return [
    state.account?.account?.id,
    r.id,
    r.session,
    r.project,
    r.wallet,
    r.privateRequest,
    r.archives,
    r.trash,
  ].join(":");
};
function applyHtml(markup: string) {
  const r = route();
  const key = viewKey();
  const changed = key !== renderedRoute;
  if (changed && renderedRoute.split(":")[1] === "S021")
    readingPositions.set(
      renderedRoute,
      root.querySelector(".content")?.scrollTop ?? 0,
    );
  if (
    changed &&
    document.activeElement instanceof HTMLElement &&
    root.contains(document.activeElement)
  )
    document.activeElement.blur();
  patchHtml(root, markup);
  if (changed) {
    const content = root.querySelector(".content");
    content?.scrollTo(
      0,
      r.id === "S021" ? (readingPositions.get(key) ?? content.scrollHeight) : 0,
    );
  }
  renderedRoute = key;
}

function renderPage() {
  if (!catalog.length) return;
  if (!state.authenticated) {
    resetChatForms();
    resetRemoteMcp();
    resetTools();
    resetSkills();
    resetPersonas();
    resetMemory();
    resetWallets();
    resetPrivateValues();
  }
  const r = route();
  const pref = preferences();
  document.documentElement.dataset.scale = pref.scale;
  document.documentElement.dataset.motion = pref.reduceMotion
    ? "reduced"
    : "system";
  if (!r.design && state.authenticated && state.account?.accountRequired) {
    if (
      (state.engine?.required ?? true) &&
      !["S037", "S016", "S040", "S079"].includes(r.id)
    ) {
      document.title = "Configurer " + assistantName();
      applyHtml(enginePage());
      return;
    }
    if (r.id === "S001" && state.engine?.ready) {
      go("S003");
      return;
    }
    if (r.id === "S002" && state.engine?.ready) {
      document.title = assistantName() + " · Configuration terminée";
      applyHtml(enginePage(undefined, true));
      return;
    }
    if (["S055", "S060"].includes(r.id)) {
      document.title = "Fournisseurs · " + assistantName();
      applyHtml(enginePage(screenById(r.id)!));
      return;
    }
  }
  if (
    !r.design &&
    state.account?.accountRequired &&
    r.id !== "S125" &&
    (!state.authenticated || r.id === "S002" || r.id === "S001")
  ) {
    document.title = "Mon compte · Nora";
    applyHtml(onboarding());
    return;
  }
  const meta = screenById(r.id)!;
  document.title = assistantLabel(meta.title) + " · " + assistantName();
  const oldContent = root.querySelector<HTMLElement>(".content");
  const oldScroll = oldContent?.scrollTop ?? 0;
  const same = renderedRoute === viewKey();
  const pinned =
    !!oldContent &&
    oldContent.scrollHeight - oldContent.clientHeight - oldScroll < 32;
  const firstBubble = oldContent?.querySelector(".bubble");
  const anchor = [
    ...(oldContent?.querySelectorAll<HTMLElement>(".bubble") ?? []),
  ].find(
    (el) =>
      el.getBoundingClientRect().bottom >
      oldContent!.getBoundingClientRect().top,
  );
  const anchorTop = anchor?.getBoundingClientRect().top;
  const markup = actual(meta);
  if (!markup) throw Error("Product route has no renderer: " + meta.id);
  applyHtml(markup);
  if (same) {
    const content = root.querySelector(".content");
    if (content) {
      const prepended =
        firstBubble && firstBubble !== content.querySelector(".bubble");
      if (r.id === "S021" && pinned && !prepended)
        content.scrollTop = content.scrollHeight;
      else
        content.scrollTop =
          (anchor?.isConnected ? content.scrollTop : oldScroll) +
          (anchor?.isConnected && anchorTop !== undefined
            ? anchor.getBoundingClientRect().top - anchorTop
            : 0);
    }
  }
}
export function render() {
  renderPage();
  syncSettingsFocus();
  applyPromptFilter();
  document
    .querySelector("#mission-search")
    ?.dispatchEvent(new Event("input", { bubbles: true }));
  if (overlayKind() === "conversation-project" && state.authenticated) {
    syncNavigation();
    syncComposer();
    return;
  }
  renderDataOverlay();
  renderConnections();
  renderMemoryDialog();
  if (route().id === "S152" || primaryAgentChild() === "persona")
    renderPersonaEditor();
  if (route().id === "S151") renderSkillEditor();
  renderRemoteMcp();
  renderPageOverlay();
  renderResume();
  renderDevTeam();
  renderAutomations();
  renderEventRules();
  renderWebhooks();
  renderNotifications();
  renderTeamModel();
  renderUsage();
  renderDelegation();
  renderConversationTrash();
  renderProviderOverlay();
  renderSharedPublication();
  syncNavigation();
  syncComposer();
  renderExecution();
  renderPrimaryAgent();
  renderLibrary();
}
function error(e: unknown) {
  if (!state.authenticated && state.initialized) render();
  notify(e instanceof Error ? e.message : "L’action n’a pas pu être terminée.");
}
document.addEventListener("click", (event) => {
  const target = (event.target as Element).closest<HTMLElement>(
    "[data-go],[data-action]",
  );
  if (!target) return;
  event.preventDefault();
  if (target.dataset.go) {
    document.querySelector<HTMLDialogElement>("#settings")?.close();
    go(target.dataset.go);
    return;
  }
  const name = target.dataset.action!;
  if (name === "instruction-copy") {
    void copyInstruction(target);
    return;
  }
  if (name.startsWith("library-")) {
    void libraryAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("usage-")) {
    void usageAction(name, render).catch(error);
    return;
  }
  if (name.startsWith("notification-")) {
    void notificationAction(name, target, render).catch(error);
    return;
  }
  if (name === "rule-tab-hooks") {
    closeAutomations();
    selectWebhookTab();
    render();
    void prepareWebhooks(render).catch(error);
    return;
  }
  if (name.startsWith("webhook-")) {
    closeAutomations();
    closeEventRules();
    void webhookAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("rule-")) {
    closeWebhooks();
    closeAutomations();
    void eventRuleAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("automation-")) {
    closeEventRules();
    closeWebhooks();
    void automationAction(name, target, render).catch(error);
    return;
  }
  if (name === "agent-primary-open") {
    closeDevTeam();
    if (route().id !== "S150" || route().agent !== "principal")
      go("S150", { agent: "principal", session: "" });
    else void openPrimaryAgent(render).catch(error);
    return;
  }
  if (name.startsWith("agent-primary-")) {
    void primaryAgentAction(name, render).catch(error);
    return;
  }
  if (name === "close-panel" && primaryAgentChild()) {
    closeExecution();
    closePersonaEditor();
    closeProviderOverlay();
    closeOverlay();
    resumePrimaryAgent();
    render();
    return;
  }
  if (name.startsWith("team-model-")) {
    teamModelAction(name, target);
    return;
  }
  if (name.startsWith("team-")) {
    void devTeamAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("work-")) {
    void durableWorkAction(name, target).catch(error);
    return;
  }
  if (name.startsWith("delegation-")) {
    void delegationAction(name, target).catch(error);
    return;
  }
  if (name.startsWith("resume-") || name.startsWith("import-")) {
    void resumeAction(name, target, render).catch(error);
    return;
  }
  if (name === "conversation-delete") {
    try {
      openConversationTrash(target.dataset.session ?? route().session ?? "");
    } catch (e) {
      error(e);
    }
    return;
  }
  if (name === "delete-cancel") {
    closeConversationTrash();
    render();
    return;
  }
  if (name === "conversation-filter") {
    const value = target.dataset.filter;
    if (!["active", "archived", "trash"].includes(value ?? "")) return;
    state.showArchived = value === "archived";
    const trash = value === "trash";
    go("S019", {
      session: "",
      trash: trash ? "true" : "",
      archives: value === "archived" ? "true" : "",
    });
    return;
  }
  if (name === "conversation-trash") {
    void toggleConversationTrash(render).catch(error);
    return;
  }
  if (name === "conversation-restore") {
    void restoreConversation(target.dataset.session ?? "", render).catch(error);
    return;
  }

  if (name === "history-window") {
    chooseHistoryWindow(target.dataset.start || undefined);
    render();
    const content = root.querySelector<HTMLElement>(".content");
    if (content)
      content.scrollTop = target.dataset.start ? 0 : content.scrollHeight;
    return;
  }
  if (name === "refresh" && route().id === "S004") {
    const form = root.querySelector<HTMLFormElement>("#overview-search");
    if (form) void prepareOverview(render, form);
    return;
  }
  if (name === "refresh" && ["S003", "S009"].includes(route().id))
    void prepareOverview(render);
  if (name === "overview-more" || name === "overview-refresh") {
    void prepareOverview(render, undefined, name === "overview-more");
    return;
  }
  if (name === "unblock-draft") {
    if (!state.session) return;
    const draft = [
      state.draft,
      `Pour reprendre « ${target.dataset.task} » (${target.dataset.need}), voici ma réponse — `,
    ]
      .filter(Boolean)
      .join("\n\n");
    state.draft = draft;
    sessionStorage.setItem("nora-draft:" + state.session, draft);
    closeOverlay();
    render();
    root.querySelector<HTMLTextAreaElement>("textarea")?.focus();
    return;
  }
  if (name === "new-chat" || name === "conversation-project") {
    void openConversationProject(
      name === "new-chat" ? "create" : "attach",
    ).catch(error);
    return;
  }
  if (name.startsWith("thread-project-")) {
    void conversationProjectAction(name).catch(error);
    return;
  }

  if (name === "prompt-library-back") {
    backToPrompts();
    return;
  }
  if (name === "review-effects") {
    void openExecutionRecovery(target.dataset.mission ?? "").catch(error);
    return;
  }
  if (name === "navigate-back") {
    closeOverlay();
    if (["S109", "S113"].includes(route().id)) closePrompts();
    else if (["S110", "S111", "S112"].includes(route().id)) backToPrompts();
    else goBack(target.dataset.fallback ?? "/");
    return;
  }
  if (name === "execution-global" || name === "execution-conversation") {
    void openExecution(
      name === "execution-global" ? "global" : "conversation",
      render,
    ).catch(error);
    return;
  }
  if (name.startsWith("shared-")) {
    void sharedPublicationAction(name, render).catch(error);
    return;
  }
  if (name.startsWith("private-")) {
    void privateValuesAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("wallets-")) {
    void walletsAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("memory-")) {
    void memoryAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("persona-")) {
    void personaAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("skills-")) {
    void skillsAction(name, target, render).catch(error);
    return;
  }
  if (name === "quick-prompts") {
    quickPrompts(target.dataset.global === "true");
    return;
  }
  if (name === "quick-prompt-insert") {
    insertQuickPrompt(target.dataset.prompt ?? "");
    return;
  }
  if (name === "quick-prompt-manage") {
    document.querySelector<HTMLDialogElement>("#settings")?.close();
    go("S109", {
      session: target.dataset.global === "true" ? "" : state.session,
    });
    return;
  }
  if (name === "menu-open") {
    openNavigation();
    return;
  }
  if (name === "menu-close") {
    closeNavigation();
    return;
  }
  if (name === "conversation-retry") {
    void navigate().catch(error);
    return;
  }
  if (name === "close-panel") {
    closePrimaryAgent();
    closeConversationTrash();
    closeExecution();
    closePersonaEditor();
    closeMemory();
    closeSharedPublication();
    resetSkillEditor();
    closeDataOverlay();
    closeRemoteMcp();
    closeConnections();
    closeResume();
    closeDevTeam();
    closeAutomations();
    closeEventRules();
    closeWebhooks();
    closeNotifications();
    closeTeamModel();
    closeUsage();
    closeDelegation();
    closePageOverlay();
    closeProviderOverlay();
  }
  if (name === "model-open-default") {
    void openModels("default").catch(error);
    return;
  }
  if (name.startsWith("model-")) {
    void modelAction(name, target, render).catch(error);
    return;
  }
  if (name === "voice-toggle") {
    void toggleVoice(render).catch(error);
    return;
  }
  if (name === "voice-read") {
    readMessage(target.dataset.mission ?? "", render);
    return;
  }
  if (name === "reload") {
    location.reload();
    return;
  }
  if (name.startsWith("chat-")) {
    void chatContentAction(name, target).catch(error);
    return;
  }
  if (name.startsWith("mcp-")) {
    void remoteMcpAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("tools-")) {
    void toolsAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("connection-")) {
    closeRemoteMcp();
    void connectionAction(name, target).catch(error);
    return;
  }
  if (name.startsWith("data-")) {
    void dataAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("engine-")) {
    void engineAction(name, target, render).catch(error);
    return;
  }
  if (name.startsWith("account-")) {
    void accountAction(name, render).catch(error);
    return;
  }
  void perform(name, target, render).catch(error);
});
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Enter" &&
    (event.target as HTMLElement).matches('[role="link"][data-go]')
  ) {
    event.preventDefault();
    (event.target as HTMLElement).click();
  }
});
document.addEventListener("submit", (event) => {
  if (
    event.target instanceof HTMLFormElement &&
    event.target.id === "primary-agent-form"
  ) {
    event.preventDefault();
    void submitPrimaryAgent(event.target, render).catch(error);
    return;
  }

  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.matches("[data-chat-form]")) {
    void submitChatForm(
      form,
      event.submitter,
      render,
      (text, displayText, key) =>
        send(render, false, { text, displayText, key }),
    );
    return;
  }
  if (form.id === "overview-search") {
    void prepareOverview(render, form);
    return;
  }
  if (form.id === "notification-settings-form") {
    void notificationAction("notification-save", form, render).catch(error);
    return;
  }
  if (form.id === "webhook-form") {
    void webhookAction("webhook-save", form, render).catch(error);
    return;
  }
  if (form.id === "event-rule-form") {
    void eventRuleAction("rule-save", form, render).catch(error);
    return;
  }
  if (form.id === "automation-form") {
    void automationAction("automation-save", form, render).catch(error);
    return;
  }
  if (form.id === "conversation-delete-form") {
    void submitConversationTrash(render).catch(error);
    return;
  }
  if (form.id === "execution-recovery-form") {
    void submitExecutionRecovery(form, render);
    return;
  }
  if (form.id === "execution-form") {
    void submitExecution(form, render);
    return;
  }
  if (form.id === "conversation-model-form") {
    void saveConversationModel(form, render).catch(error);
    return;
  }
  if (form.id.startsWith("private-")) {
    void privateValuesSubmit(form, render);
    return;
  }
  if (["wallets-search-form", "wallets-assets-filter"].includes(form.id)) {
    void walletsSubmit(form, render);
    return;
  }
  if (form.id.startsWith("memory-")) {
    void submitMemory(form, render).catch(error);
    return;
  }
  if (form.id === "remote-mcp-form") {
    void submitRemoteMcp(form, render).catch(error);
    return;
  }
  if (form.id === "connection-form") {
    void submitConnection(form, render, () =>
      (async () => {
        await prepareRemoteMcp(route().id, render);
        await dataAction("data-refresh", form, render);
      })(),
    ).catch(error);
    return;
  }
  if (form.id.startsWith("data-")) {
    void submitData(form, render).catch(error);
    return;
  }
  if (form.id.startsWith("engine-")) {
    void submitEngine(form, render, refresh).catch(error);
    return;
  }
  if (form.id === "account-form") {
    void submitAccount(form, render, refresh).catch(error);
    return;
  }
  if (form.id === "skill-content-form") {
    void submitSkillContent(form, () => reloadSkills(render)).catch(error);
    return;
  }
  if (["skill-package-form", "skill-install-form"].includes(form.id)) {
    void submitSkillEditor(form, () => reloadSkills(render)).catch(error);
    return;
  }
  if (form.id === "persona-form") {
    void submitPersona(render).catch(error);
    return;
  }
  if (form.id === "conversation-project-form") {
    void submitConversationProject(render).catch(error);
    return;
  }
  if (form.id === "composer") {
    void send(render).catch(error);
    return;
  }
  try {
    void submitForm(form, render).catch(error);
  } catch (e) {
    error(e);
  }
});
document.addEventListener("input", (event) => {
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("form[data-chat-form]")
  ) {
    chatFormInput(event.target);
    return;
  }
  if (event.target instanceof HTMLElement) setupInput(event.target);
  if (
    event.target instanceof HTMLInputElement &&
    event.target.id === "team-search"
  )
    filterDevTeam(event.target.value);
  if (
    event.target instanceof HTMLElement &&
    (event.target.closest("#remote-mcp-form") ||
      ["mcp-project-search", "mcp-tool-search", "mcp-server-search"].includes(
        event.target.id,
      ))
  ) {
    remoteMcpInput(event.target);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#webhook-form")
  ) {
    webhookInput(event.target);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#event-rule-form")
  ) {
    eventRuleInput(event.target);
    return;
  }
  if (event.target instanceof HTMLElement) filterTeamModels();
  const el = event.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement))
    return;
  if (el.closest("#memory-editor-form")) {
    memoryInput(el);
    return;
  }
  if (el.closest("#persona-form")) {
    personaInput(el);
    return;
  }
  if (el.closest("#skill-package-form")) {
    skillEditorInput(el);
    return;
  }
  if (el.id === "thread-project-search") {
    searchConversationProjects(el.value);
    return;
  }
  if (el.matches('#conversation-project-form [name="projectId"]')) {
    selectConversationProject(el.value);
    return;
  }
  if (el.id === "prompt-search") {
    filterPrompts(el.value);
    return;
  }
  if (el.id === "tool-search") {
    filterTools(el.value);
    return;
  }
  if (el.id === "skill-search") {
    filterSkills(el.value);
    return;
  }
  if (el.id === "quick-prompt-search") {
    filterQuickPrompts(el.value);
    return;
  }
  if (el.id.startsWith("model-")) {
    filterPicker();
    filterEngineCatalog();
    return;
  }
  if (el.closest("#account-form,.engine-form,.data-form")) return;
  if (el.id === "global-prompt") {
    state.globalDraft = el.value;
    sessionStorage.setItem("nora-global-draft", el.value);
    syncComposer();
    return;
  }
  if (el.id === "prompt") {
    state.draft = el.value;
    sessionStorage.setItem("nora-draft", state.draft);
    if (state.session)
      sessionStorage.setItem("nora-draft:" + state.session, state.draft);
    syncComposer();
    return;
  }
  if (el.id === "mission-search")
    state.missionQuery = { owner: state.account?.account?.id, value: el.value };
  const query = el.value.toLocaleLowerCase("fr-FR");
  const selector =
    el.id === "catalog-search"
      ? ".catalog-entry"
      : el.id === "prompt-search"
        ? ".prompt-item"
        : el.id === "mission-search"
          ? ".mission-entry"
          : null;
  if (selector) {
    root.querySelectorAll<HTMLElement>(selector).forEach((item) => {
      item.hidden = !(item.dataset.name ?? item.textContent ?? "")
        .toLocaleLowerCase("fr-FR")
        .includes(query);
    });
  }
});
document.addEventListener("change", (event) => {
  const form = (event.target as Element).closest<HTMLFormElement>(
      "#private-fill-form",
    ),
    hint = form?.querySelector<HTMLElement>("#private-duration");
  if (!form || !hint) return;
  const data = new FormData(form);
  hint.textContent = data.has("retain")
    ? "Dans le coffre jusqu’au retrait. Réutilisable pour " +
      (data.get("scope") === "project"
        ? "ce projet"
        : data.get("scope") === "conversation"
          ? "cette conversation"
          : "ce compte") +
      "."
    : "En mémoire temporaire, au plus tard jusqu’au " +
      new Date(hint.dataset.expiry!).toLocaleString("fr-FR") +
      ".";
});
let navigationGeneration = 0;
let navigatingPrompt = false;
let promptBackdropScroll: number | undefined;
async function navigate() {
  captureSettingsDraft();
  closeConversationTrash();
  if (overlayKind() === "conversation-project") closeOverlay();
  const ticket = ++navigationGeneration;
  const owner = state.account?.account?.id;
  const current = () =>
    ticket === navigationGeneration && owner === state.account?.account?.id;
  if (!catalog.length) return;
  const settingsLegacy = route();
  if (["S083", "S085"].includes(settingsLegacy.id)) {
    history.replaceState(
      { nora: true },
      "",
      href("S079", {
        settingsTab: settingsLegacy.id === "S085" ? "system" : "general",
        session: settingsLegacy.session,
      }),
    );
  }
  const legacyMenu = route().id === "S006";
  if (legacyMenu) history.replaceState(history.state, "", href("S003"));
  normalizeLocation();
  const r = route();
  if (r.id !== "S150" || r.agent !== "principal") closePrimaryAgent(false);
  if (
    state.authenticated &&
    state.engine?.ready &&
    r.id === "S152" &&
    !r.session
  ) {
    history.replaceState(
      { nora: true },
      "",
      href("S150", { agent: "principal", session: "" }),
    );
    await navigate();
    return;
  }
  if (state.authenticated && state.engine?.ready) {
    const missingDestination =
      ["S115", "S116", "S121", "S128"].includes(r.id) && !r.session
        ? "S019"
        : ["S010", "S011", "S012"].includes(r.id) && !r.project
          ? "S007"
          : ["S039", "S040"].includes(r.id) && !r.mission
            ? "S037"
            : undefined;
    if (missingDestination) {
      history.replaceState(
        { nora: true },
        "",
        href(missingDestination, { session: "" }),
      );
      await navigate();
      return;
    }
    if (r.id === "S121" && r.session) {
      history.replaceState(
        { nora: true },
        "",
        href("S021", { session: r.session }),
      );
      await navigate();
      if (
        navigationGeneration === ticket + 1 &&
        owner === state.account?.account?.id &&
        route().id === "S021" &&
        route().session === r.session &&
        details.has(r.session)
      )
        await openModels();
      return;
    }
  }
  if (
    !["S021", "S122"].includes(r.id) ||
    r.id === "S122" ||
    r.session !== state.session
  )
    stopVoice();
  if (state.authenticated && r.id === "S021" && r.session) {
    switchDraft(r.session);
    conversations.loading = true;
    render();
  }
  if (state.authenticated && promptRouteIds.has(r.id)) {
    await refreshStore();
    if (!current()) return;
  }
  if (r.id === "S019") selectConversationList(r.trash);
  const inPrompts = promptRouteIds.has(r.id);
  if (inPrompts && !navigatingPrompt)
    promptBackdropScroll = root.querySelector(".content")?.scrollTop;
  const restoredScroll =
    !inPrompts && navigatingPrompt ? promptBackdropScroll : undefined;
  navigatingPrompt = inPrompts;
  if (!inPrompts) promptBackdropScroll = undefined;
  closeSharedPublication();
  closeExecution();
  // Selecting a settings section is local UI navigation, not a profile sync.
  if (state.authenticated && r.id === "S079") {
    render();
    if ((r.settingsTab ?? "general") === "general") void prepareLibrary(render);
  }
  if (state.authenticated && !r.design && ["S055", "S060"].includes(r.id))
    await prepareEngineRoute(r.id);
  if (!current()) return;
  await prepareRemoteMcp(r.id, render);
  if (!current()) return;
  await prepareDataRoute(r, render);
  if (!current()) return;
  if (state.authenticated) {
    if (r.id === "S155") await prepareNotifications(render);
    else void prepareNotifications(render);
    if (!current()) return;
    if (r.id === "S079" && r.settingsTab === "notifications")
      await prepareNotificationSettingsPage();
    if (!current()) return;
    await resumeNotificationIntent();
    if (!current()) return;
  }
  if (r.id === "S154" && state.authenticated) await prepareAutomations(render);
  if (!current()) return;
  if (r.id === "S154" && state.authenticated && rulesMode())
    await prepareEventRules(render);
  if (!current()) return;
  if (r.id === "S154" && state.authenticated && hooksMode())
    await prepareWebhooks(render);
  if (!current()) return;
  if (r.id === "S150" && state.authenticated) await prepareDevTeam(render);
  if (!current()) return;
  if (
    r.id === "S150" &&
    r.agent === "principal" &&
    state.authenticated &&
    state.engine?.ready
  ) {
    await openPrimaryAgent(render);
    if (!current()) return;
  }
  if (r.id === "S113") state.promptTab = "active";
  if (r.id === "S122" && state.authenticated) {
    history.replaceState({ nora: true }, "", href("S019", { session: "" }));
    await navigate();
    if (
      navigationGeneration !== ticket + 1 ||
      owner !== state.account?.account?.id ||
      route().id !== "S019"
    )
      return;
    await openConversationProject("create");
    return;
  }
  const chat = ["S021", "S122"].includes(r.id);
  if (chat && state.authenticated) {
    let id = r.session;
    id ??= state.session ?? pendingSession() ?? lastConversation();
    if (!id) {
      await loadSessions();
      if (!current()) return;
      id = conversations.items[0]?.id;
    }
    if (!id) {
      history.replaceState({ nora: true }, "", href("S019", { session: "" }));
      await navigate();
      if (
        navigationGeneration !== ticket + 1 ||
        owner !== state.account?.account?.id ||
        route().id !== "S019"
      )
        return;
      await openConversationProject("create");
      return;
    }
    if (isNewSession(id)) await createConversation(id);
    if (!current()) return;
    switchDraft(id);
    history.replaceState(
      { nora: true },
      "",
      href("S021", { session: id, mission: r.mission }),
    );
    state.selectedMission = r.mission;
    conversations.loading = true;
    render();
    try {
      await readSession(id);
      if (!current()) return;
      await loadAttachments(id);
      if (!current()) return;
    } catch (e) {
      if (!current()) return;
      conversations.loading = false;
      historyErrors.set(id, {
        missing: e instanceof ApiError && e.status === 404,
        message: (e as Error).message,
      });
      error(e);
      render();
      return;
    }
    rememberConversation(id);
  } else if (r.session) {
    switchDraft(r.session);
    try {
      await readSession(r.session);
      if (!current()) return;
      await loadAttachments(r.session);
      if (!current()) return;
      if (["S116", "S128"].includes(r.id)) await loadHistory(r.session);
    } catch (e) {
      if (!current()) return;
      error(e);
    }
  }
  if (!current()) return;
  if (
    state.authenticated &&
    ((r.id === "S079" && r.settingsTab === "system") ||
      ["S021", "S116", "S128"].includes(r.id))
  ) {
    try {
      await loadExecution();
      if (!current()) return;
    } catch (e) {
      if (!current()) return;
      error(e);
    }
  }
  if (!current()) return;
  if (!state.authenticated) resetExecution();
  await prepareTools(r.id, render);
  if (!current()) return;
  await prepareSkills(r.id, render);
  if (!current()) return;
  await prepareWallets(r.id, render);
  await preparePrivateValues(r.id, render);
  if (!current()) return;
  await prepareMemory(r.id, render);
  if (!current()) return;
  await preparePersonas(r.id, render);
  if (!current()) return;
  void prepareOverview(render);
  if (r.mission) state.selectedMission = r.mission;
  render();
  if (restoredScroll !== undefined)
    root.querySelector(".content")?.scrollTo(0, restoredScroll);
  if (
    state.authenticated &&
    ["S021", "S122"].includes(r.id) &&
    state.session &&
    !isNewSession(state.session)
  ) {
    const session = state.session;
    try {
      const startRevision = revisionFor(session);
      await loadHistory(session);
      const seen = new Set<string>();
      while (
        current() &&
        r.mission &&
        !state.missions.some(
          (m) => m.sessionId === session && m.id === r.mission,
        )
      ) {
        const cursor = conversations.historyNext.get(session);
        if (!cursor || seen.has(cursor)) break;
        seen.add(cursor);
        await loadHistory(session, true);
      }
      if (!current()) return;
      await loadProgress();
      const initial = await startRevision;
      if (current()) lastRevision = initial;
      if (!current()) return;
      void refreshTelemetry(render);
      if (state.session === session) {
        render();
        if (restoredScroll !== undefined)
          root.querySelector(".content")?.scrollTo(0, restoredScroll);
        else if (r.mission && /^[a-f0-9-]{36}$/i.test(r.mission))
          requestAnimationFrame(() => {
            if (current())
              root
                .querySelector(
                  `article[data-mission="${CSS.escape(r.mission!)}"]`,
                )
                ?.scrollIntoView({ block: "start" });
          });
      }
    } catch (e) {
      if (!current()) return;
      error(e);
      render();
    }
  } else if (state.authenticated && r.id === "S019") {
    state.showArchived = !!r.archives;
    try {
      await loadSessions(false, r.trash);
      if (current()) render();
    } catch (e) {
      if (!current()) return;
      error(e);
    }
  }

  if (r.id === "S040" && !r.design) {
    try {
      await journal();
      if (current()) render();
    } catch (e) {
      if (!current()) return;
      error(e);
    }
  }
  if (!current()) return;
  if (history.state === null)
    history.replaceState({ nora: true }, "", location.href);
  if (legacyMenu) openNavigation();
}
async function start() {
  try {
    await loadCatalog();
    const ticket = new URLSearchParams(location.hash.slice(1)).get("access");
    if (ticket) {
      history.replaceState({ nora: false }, "", location.pathname);
      try {
        await request("/session", "POST", { ticket });
        notify("Installation prête. Connecte ton compte MCP.");
      } catch (e) {
        state.error = (e as Error).message;
        history.replaceState(history.state, "", href("S125"));
      }
    } else if (history.state === null)
      history.replaceState({ nora: false }, "", location.href);
    await sessionState();
    if (state.authenticated) {
      await refresh();
    }
    state.initialized = true;
    await navigate();
  } catch (e) {
    state.error = (e as Error).message;
    if (catalog.length) {
      render();
      notify(state.error);
    } else
      root.innerHTML = `<main class="load-error"><h1>Nora</h1><p>${esc(state.error)}</p><button data-action="reload">Réessayer</button></main>`;
  }
}
document.addEventListener(
  "cancel",
  (event) => {
    if ((event.target as HTMLElement)?.dataset.overlay === "skill-editor") {
      event.preventDefault();
      resetSkillEditor();
    }
  },
  true,
);
document.addEventListener(
  "cancel",
  (event) => {
    if ((event.target as HTMLElement)?.dataset.overlay === "persona-editor") {
      event.preventDefault();
      closePersonaEditor();
    }
  },
  true,
);
document.addEventListener("change", (event) => {
  const walletTarget = event.target;
  if (
    (walletTarget instanceof HTMLSelectElement ||
      (walletTarget instanceof HTMLInputElement &&
        walletTarget.type === "checkbox")) &&
    walletTarget.form?.matches("#wallets-assets-filter,#wallets-search-form")
  ) {
    walletTarget.form.requestSubmit();
    return;
  }

  if (
    event.target instanceof HTMLSelectElement &&
    event.target.id === "team-filter"
  )
    setTeamFilter(event.target.value);
  if (
    event.target instanceof HTMLElement &&
    (event.target.closest("#remote-mcp-form") ||
      event.target.matches("[name=mcp-project]"))
  ) {
    remoteMcpInput(event.target, true);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#notification-settings-form")
  ) {
    notificationInput(event.target);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#webhook-form")
  ) {
    webhookInput(event.target);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#event-rule-form")
  ) {
    eventRuleInput(event.target, true);
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    event.target.closest("#automation-form")
  ) {
    automationInput(event.target);
    return;
  }
  if (event.target instanceof HTMLElement)
    void teamModelChange(event.target).catch(error);
  const memoryTarget = event.target;
  if (
    memoryTarget instanceof HTMLSelectElement &&
    memoryTarget.closest("#memory-editor-form")
  ) {
    memoryInput(memoryTarget);
    render();
    return;
  }
  const personaTarget = event.target;
  if (
    personaTarget instanceof HTMLSelectElement &&
    personaTarget.closest("#persona-form")
  ) {
    personaInput(personaTarget);
    return;
  }
  const skillTarget = event.target;
  if (
    skillTarget instanceof HTMLInputElement &&
    ["skill-files", "skill-folder"].includes(skillTarget.id)
  ) {
    void skillEditorFiles(skillTarget).catch(error);
    return;
  }
  if (
    skillTarget instanceof HTMLSelectElement &&
    skillTarget.name === "skill-scope"
  ) {
    skillEditorInput(skillTarget);
    return;
  }
  const input = event.target;
  if (
    input instanceof HTMLElement &&
    input.id.startsWith("model-") &&
    input.id !== "model-provider"
  ) {
    filterPicker();
    filterEngineCatalog();
    return;
  }
  if (input instanceof HTMLSelectElement && input.id === "model-provider") {
    void modelAction("model-provider", input, render).catch(error);
    return;
  }
  if (input instanceof HTMLSelectElement && input.id === "engine-model")
    changeEngineModel(input.value, render);
});
setInterval(() => {
  void pollDelegation();
}, 1000);
setInterval(() => {
  void pollEngine(render);
  void pollConversationSync(render);
}, 2000);
setInterval(() => {
  if (
    state.authenticated &&
    !document.hidden &&
    route().id === "S154" &&
    !document.querySelector("dialog[open]")
  )
    void (hooksMode()
      ? prepareWebhooks(render, true)
      : rulesMode()
        ? prepareEventRules(render, true)
        : prepareAutomations(render, true));
}, 15000);
initLibrary(render);
initSelectSheets();
initNavigation();
initViewport();
initSettingsNavigation(() => {
  closeNavigation();
  void navigate().catch(error);
});
initRouter(() => {
  closeNavigation();
  void navigate().catch(error);
});
window.addEventListener("hashchange", () => {
  closeNavigation();
  if (location.hash.startsWith("#access=")) void start();
  else void navigate();
});
initConversationRecovery(render);
let lastRevision: string | null = null;
let polling = false,
  ticks = 0;
setInterval(() => {
  if (
    polling ||
    state.pending ||
    !state.authenticated ||
    document.hidden ||
    !navigator.onLine
  )
    return;
  ticks++;
  if (
    !state.missions.some((m) => ["queued", "running"].includes(m.status)) &&
    !hasPendingProgress() &&
    ticks % 15 !== 0
  )
    return;
  polling = true;
  const session = state.session,
    chat = ["S021", "S122"].includes(route().id);
  void (async () => {
    const revision = chat && session ? await revisionFor(session) : null;
    if (session !== state.session || !state.authenticated) return;
    if (
      revision &&
      revision === lastRevision &&
      !state.missions.some(
        (m) => m.sessionId === session && progress.get(m.id)?.more,
      ) &&
      ticks % 30 !== 0 &&
      !historyErrors.has(session!) &&
      !progressErrors.size
    )
      return;
    await refresh();
    if (session !== state.session) return;
    if (chat) await loadProgress();
    if (route().id === "S003") void prepareOverview(render);
    void refreshTelemetry(render);
    if (document.querySelector("dialog[open]")) {
      lastRevision = null;
      return;
    }
    if (
      ["S003", "S021", "S022", "S037", "S039", "S041", "S097"].includes(
        route().id,
      )
    )
      render();
    lastRevision = revision;
  })()
    .catch(() => {
      render();
    })
    .finally(() => {
      polling = false;
    });
}, 2000);
let network = 0;
let networkTimer: ReturnType<typeof setTimeout> | undefined;
document.addEventListener("nora-network", (event) => {
  network = Math.max(0, network + (event as CustomEvent<number>).detail);
  if (!network) {
    clearTimeout(networkTimer);
    networkTimer = undefined;
    document.body.classList.remove("network-busy");
  } else if (!networkTimer)
    networkTimer = setTimeout(() => {
      if (network) document.body.classList.add("network-busy");
    }, 180);
  document
    .querySelector("#network-progress")
    ?.setAttribute("aria-hidden", String(network === 0));
});
document.addEventListener("nora-auth-expired", () => {
  navigationGeneration++;
  state.authenticated = false;
  bindRequestProfile(undefined);
  resetConversationReads();
  resetConversationRecovery();
  readingPositions.clear();
  state.missions = [];
  state.events = [];
  state.missionQuery = undefined;
  state.capabilities = null;
  resetRemoteMcp();
  resetData();
  details.clear();
  historyErrors.clear();
  resetOverview();
  progress.clear();
  closeConnections();
  closeResume();
  resetDevTeam();
  resetLibrary();
  closePrimaryAgent();
  resetAutomations();
  resetEventRules();
  resetWebhooks();
  resetNotifications();
  closeTeamModel();
  resetUsage();
  closeDelegation();
  closeDataOverlay();
  closePageOverlay();
  closeProviderOverlay();
  closeOverlay();
  stopVoice();
  render();
});
// Show the empty native shell before any authenticated data arrives.
root.innerHTML =
  '<div class="initial-loading" role="status">Nora · Chargement de ton espace…</div>';
void start();

document.querySelector("#settings")?.addEventListener("cancel", (event) => {
  if (primaryAgentChild()) {
    event.preventDefault();
    closeExecution();
    closePersonaEditor();
    closeProviderOverlay();
    closeOverlay();
    resumePrimaryAgent();
    render();
    return;
  }
  closePrimaryAgent();
  closeConversationTrash();
  closeExecution();
  closeSharedPublication();
  closeMemory();
  closeDataOverlay();
  closeConnections();
  closeResume();
  closeDevTeam();
  closeAutomations();
  closeEventRules();
  closeWebhooks();
  closeNotifications();
  closeTeamModel();
  closeUsage();
  closeDelegation();
  closePageOverlay();
  closeProviderOverlay();
});
document.addEventListener("nora-connect-provider", (event) => {
  const value = (
    event as CustomEvent<{
      provider: string;
      scope: "conversation" | "default";
    }>
  ).detail;
  connectProvider(value.provider, value.scope);
  render();
});

document
  .querySelector<HTMLDialogElement>("#settings")
  ?.addEventListener("close", () => {
    if (!document.querySelector<HTMLDialogElement>("#settings")?.open)
      closeRemoteMcp();
    const dialog = document.querySelector<HTMLDialogElement>("#settings")!;
    if (!dialog.open) {
      document.dispatchEvent(new Event("nora-overlay-change"));
      dialog.replaceChildren();
      delete dialog.dataset.overlay;
      dialog.className = "";
    }
  });

document.addEventListener("nora-open-automation", (event) => {
  const target = document.createElement("button");
  target.dataset.id = (event as CustomEvent<{ id: string }>).detail.id;
  void automationAction("automation-open", target, render).catch(error);
});

setInterval(() => {
  if (
    state.authenticated &&
    !document.hidden &&
    !document.querySelector("dialog[open]")
  )
    void prepareNotifications(render, true);
}, 15000);
if (isSecureContext && "serviceWorker" in navigator)
  void navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .catch(() => {});

document.addEventListener(
  "toggle",
  (event) => {
    if (event.target instanceof HTMLDetailsElement)
      remoteMcpToggle(event.target);
  },
  true,
);

document.querySelector("#settings")?.addEventListener("close", () => {
  if (primaryAgentChild()) {
    closeExecution();
    closePersonaEditor();
    closeProviderOverlay();
    if (resumePrimaryAgent()) render();
  }
});
