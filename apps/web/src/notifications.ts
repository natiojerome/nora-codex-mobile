import { applyHtml } from "./dom.js";
import { route as currentRoute } from "./router.js";
import { pageRefresh } from "./page-toolbar.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { frame, access } from "./components.js";
import type { Screen } from "./catalog.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { go } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { setNotificationUnread } from "./notification-state.js";
interface Item {
  id: string;
  seq: string;
  kind: string;
  sessionId: string | null;
  missionId: string | null;
  title: string;
  status: string | null;
  createdAt: string;
  readAt: string | null;
}
interface Pref {
  completed: boolean;
  failed: boolean;
  attention: boolean;
  pushEnabled: boolean;
}
let paged = false;
let settingsEpoch = 0;
let owner = "",
  generation = 0,
  loading = false,
  error = "",
  items: Item[] | null = null,
  unread = 0,
  through = "0",
  next: string | null = null,
  filter = false;
let settings: {
  owner: string;
  location: string;
  version: number;
  value: Pref;
  server: { available: boolean; publicKey: string | null };
  browser: { active: boolean; devices: number; lastTest: string | null };
  busy: boolean;
  error: string;
  needsRead: boolean;
  testId: string;
} | null = null;
let inline: {
  owner: string;
  location: string;
  loading: boolean;
  error: string;
} | null = null;
const account = () => state.account?.account?.id ?? "";
const labels: Record<string, string> = {
  completed: "Mission terminée",
  failed: "Mission interrompue",
  attention: "Vérification nécessaire",
  test: "Test de notification",
};
const supported = () =>
  isSecureContext &&
  "Notification" in window &&
  "serviceWorker" in navigator &&
  "PushManager" in window;
const registration = () =>
  navigator.serviceWorker.register("/sw.js", { scope: "/" });
export function closeNotifications() {
  settingsEpoch++;
  settings = null;
  inline = null;
  if (overlayKind() === "notifications") closeOverlay();
}
export function resetNotifications() {
  generation++;
  owner = "";
  items = null;
  filter = false;
  paged = false;
  error = "";
  loading = false;
  unread = 0;
  through = "0";
  next = null;
  setNotificationUnread(0);
  closeNotifications();
}
export async function prepareNotifications(
  render: () => void,
  force = false,
  more = false,
) {
  if (!state.authenticated) return;
  if (owner !== account()) {
    resetNotifications();
    owner = account();
  }
  if ((loading && !force) || (items && !force && !more)) return;
  loading = true;
  error = "";
  const own = owner,
    ticket = ++generation;
  try {
    const result = await request<{
      items: Item[];
      unread: number;
      through: string;
      next: string | null;
    }>(
      "/notifications" +
        (filter || (more && next)
          ? "?" +
            new URLSearchParams({
              ...(filter ? { unread: "true" } : {}),
              ...(more && next ? { before: next } : {}),
            })
          : ""),
    );
    if (own === account() && ticket === generation) {
      if (!Array.isArray(result.items) || !Number.isInteger(result.unread))
        throw Error("Liste indisponible.");
      if (more) paged = true;
      const map = new Map((paged ? (items ?? []) : []).map((n) => [n.id, n]));
      for (const row of result.items) map.set(row.id, row);
      items = [...map.values()]
        .filter((n) => !filter || !n.readAt)
        .sort((a, b) => Number(BigInt(b.seq) - BigInt(a.seq)));
      if (filter) items = items.slice(0, result.unread);
      unread = result.unread;
      if (!more) through = result.through;
      if (more || !paged) next = result.next;
      setNotificationUnread(unread, owner);
    }
  } catch (e) {
    if (ticket === generation)
      error = e instanceof Error ? e.message : "Notifications indisponibles.";
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
export function notificationsPage(meta: Screen) {
  if (!state.authenticated) return access();
  const current = owner === account() ? items : null;
  return frame(
    meta,
    `<div id="notification-toolbar" class="page-toolbar"><div class="segment"><button data-action="notification-all" class="${!filter ? "active" : ""}" aria-pressed="${!filter}">Tout</button><button data-action="notification-unread" class="${filter ? "active" : ""}" aria-pressed="${filter}">Non lues${unread ? " · " + (unread > 99 ? "99+" : unread) : ""}</button></div><button class="iconbutton" data-action="notification-settings" aria-label="Réglages des notifications">${icon("sliders", 20)}</button><button type="button" class="button soft notification-bulk" aria-label="Tout marquer comme lu" title="Tout marquer comme lu" data-action="notification-read-all" ${loading || !current || !unread ? "disabled" : ""}>${icon("check", 18)}<span>Tout marquer comme lu</span></button>${pageRefresh("notification-refresh", "Actualiser les notifications", loading)}</div>${error ? `<p role="alert">${esc(error)}</p>` : ""}${
      loading && !current
        ? '<p role="status">Chargement…</p>'
        : error && !current
          ? ""
          : current?.filter((n) => !filter || !n.readAt).length
            ? `${current
                .filter((n) => !filter || !n.readAt)
                .map(
                  (n) =>
                    `<button class="route-row notification-row ${n.readAt ? "" : "is-unread"}" data-action="notification-open" data-id="${n.id}"><span class="rowicon">${icon(n.kind === "attention" ? "shield" : n.kind === "failed" ? "activity" : "bell", 20)}</span><span class="notification-summary"><strong>${esc(n.kind === "attention" && n.status !== "needs_reconciliation" ? "État mis à jour" : (labels[n.kind] ?? "Notification"))}</strong><span>${esc(n.title)}</span><small>${esc(new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(n.createdAt)))}</small></span>${icon("chevron", 16)}</button>`,
                )
                .join("")}`
            : '<section class="empty-state"><h2>Tout est à jour</h2><p>Tes résultats et demandes de vérification apparaîtront ici.</p></section>'
    }${next ? '<button class="button soft" data-action="notification-more">Afficher la suite</button>' : ""}`,
    { subtitle: "Résultats et vérifications" },
  );
}
export async function openNotification(id: string) {
  const own = account(),
    item = await request<Item>("/notifications/" + id);
  if (own !== account()) return;
  await request("/notifications/" + id + "/read", "POST", {}).catch(() => {});
  if (own !== account()) return;
  const row = items?.find((n) => n.id === id);
  if (row && item.readAt) row.readAt = item.readAt;
  if (item.sessionId)
    go("S021", {
      session: item.sessionId,
      ...(item.missionId ? { mission: item.missionId } : {}),
    });
  else go("S155");
}
export function rememberNotificationIntent() {
  const id = new URL(location.href).searchParams.get("notification");
  if (id && /^[a-f0-9-]{36}$/i.test(id))
    sessionStorage.setItem("nora.notificationIntent", id);
}
export async function resumeNotificationIntent() {
  if (!state.authenticated) return;
  const id = sessionStorage.getItem("nora.notificationIntent");
  if (!id) return;
  sessionStorage.removeItem("nora.notificationIntent");
  try {
    await openNotification(id);
  } catch {
    notify("Notification indisponible pour ce profil.");
    go("S155");
  }
}
function capture() {
  const f = document.querySelector<HTMLFormElement>(
    "#notification-settings-form",
  );
  if (!f || !settings || settings.busy) return;
  const data = new FormData(f);
  settings.value = {
    completed: data.has("completed"),
    failed: data.has("failed"),
    attention: data.has("attention"),
    pushEnabled: data.has("pushEnabled"),
  };
}
export function notificationInput(target: HTMLElement) {
  if (target.closest("#notification-settings-form")) capture();
}
async function loadSettings(asPage = !!inline) {
  const ticket = ++settingsEpoch;
  settings = null;
  inline = asPage
    ? {
        owner: account(),
        location: location.pathname + location.search,
        loading: true,
        error: "",
      }
    : null;
  if (asPage) renderNotifications();
  else
    showOverlay(
      "notifications",
      "Notifications",
      '<p role="status">Chargement…</p>',
    );
  const own = account(),
    dialogLocation = location.pathname + location.search;
  try {
    const [pref, server, browser] = await Promise.all([
      request<{ version: number; value: Pref }>("/notifications/preferences"),
      request<{ available: boolean; publicKey: string | null }>("/push/key"),
      request<{ active: boolean; devices: number; lastTest: string | null }>(
        "/push/browser",
      ),
    ]);
    if (
      ticket !== settingsEpoch ||
      own !== account() ||
      dialogLocation !== location.pathname + location.search
    )
      return;
    settings = {
      location: dialogLocation,
      owner: own,
      ...pref,
      server,
      browser,
      busy: false,
      error: "",
      needsRead: false,
      testId: crypto.randomUUID(),
    };
    if (inline) inline.loading = false;
    renderNotifications();
  } catch (e) {
    if (
      ticket === settingsEpoch &&
      own === account() &&
      dialogLocation === location.pathname + location.search
    )
      if (asPage && inline) {
        inline.loading = false;
        inline.error =
          e instanceof Error ? e.message : "Réglages indisponibles.";
        renderNotifications();
      } else
        showOverlay(
          "notifications",
          "Notifications",
          '<p role="alert">' +
            esc(e instanceof Error ? e.message : "Réglages indisponibles.") +
            "</p>",
          {
            footer:
              '<button class="button soft" data-action="notification-settings">Réessayer</button>',
          },
        );
  }
}
const testLabels: Record<string, string> = {
  pending: "Test en attente.",
  sending: "Envoi du test…",
  accepted: "Test accepté par le service push. Vérifie ton appareil.",
  rejected: "Test refusé. Désactive puis réactive cet appareil.",
  expired: "Test expiré.",
  skipped: "Test non envoyé : réglages, lecture ou session modifiés.",
};
function notificationSettingsView(d: NonNullable<typeof settings>) {
  const permission = supported() ? Notification.permission : "unsupported";
  const status = !supported()
    ? "Ce navigateur ne permet pas les alertes ici. Sur iPhone, ajoute Nora à l’écran d’accueil."
    : permission === "denied"
      ? "Autorisation refusée. Modifie les réglages de notifications du navigateur."
      : !d.server.available
        ? "Le service push n’est pas disponible."
        : d.browser.active
          ? "Cet appareil est activé."
          : "Cet appareil n’est pas activé.";
  return {
    body: `${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}<form id="notification-settings-form" ${d.busy ? 'inert aria-busy="true"' : ""}>${[
      ["completed", "Mission terminée"],
      ["failed", "Échec"],
      ["attention", "Vérification nécessaire"],
      ["pushEnabled", "Alertes push du profil"],
    ]
      .map(
        ([key, label]) =>
          `<label class="checkrow"><input type="checkbox" name="${key}" ${d.value[key as keyof Pref] ? "checked" : ""}>${label}</label>`,
      )
      .join(
        "",
      )}</form><hr><h3>Sur cet appareil</h3><p class="hint">${esc(status)}</p><div class="automation-actions">${supported() && d.server.available && permission !== "denied" ? `<button class="button soft" data-action="notification-device" ${d.busy ? "disabled" : ""}>${d.browser.active ? "Désactiver cet appareil" : "Activer sur cet appareil"}</button>` : ""}${d.browser.active ? `<button class="button soft" data-action="notification-test" ${d.busy || !d.value.pushEnabled ? "disabled" : ""}>Envoyer un test</button>` : ""}<button class="button soft" data-action="notification-device-refresh" ${d.busy ? "disabled" : ""}>Vérifier l’état</button></div>${d.browser.lastTest ? `<p role="status">${esc(testLabels[d.browser.lastTest] ?? "État du test indisponible.")}</p>` : ""}`,
    footer: `${d.needsRead ? '<button class="button soft" data-action="notification-reread">Relire</button>' : ""}<button class="button primary" data-action="notification-save" ${d.busy || d.needsRead ? "disabled" : ""}>${d.busy ? "Enregistrement…" : "Enregistrer"}</button>`,
  };
}
export function notificationSettingsMarkup() {
  if (
    !inline ||
    inline.owner !== account() ||
    inline.location !== location.pathname + location.search
  )
    return '<p role="status">Chargement…</p>';
  if (inline.error)
    return `<p class="account-error" role="alert">${esc(inline.error)}</p><button class="button soft" data-action="notification-settings-inline">Réessayer</button>`;
  if (inline.loading || !settings) return '<p role="status">Chargement…</p>';
  const view = notificationSettingsView(settings);
  return view.body + `<div class="settings-actions">${view.footer}</div>`;
}
export async function prepareNotificationSettingsPage() {
  if (
    inline?.owner === account() &&
    inline.location === location.pathname + location.search &&
    settings
  ) {
    renderNotifications();
    return;
  }
  await loadSettings(true);
}
export function renderNotifications() {
  const here = location.pathname + location.search;
  if (inline) {
    if (inline.owner !== account() || inline.location !== here) {
      if (
        inline.owner === account() &&
        currentRoute().id === "S079" &&
        !inline.loading &&
        !settings?.busy
      )
        return;
      closeNotifications();
      return;
    }
    const host = document.querySelector<HTMLElement>(
      "#settings-notification-panel",
    );
    if (host) applyHtml(host, notificationSettingsMarkup());
    return;
  }
  const d = settings;
  if (!d) return;
  if (d.owner !== account() || d.location !== here) {
    closeNotifications();
    return;
  }
  const view = notificationSettingsView(d);
  showOverlay("notifications", "Notifications", view.body, {
    footer: view.footer,
  });
}
async function device(d: NonNullable<typeof settings>) {
  if (d.browser.active) {
    await request("/push/browser", "DELETE");
    const sub = await (await registration()).pushManager.getSubscription();
    await sub?.unsubscribe().catch(() => {});
    return;
  }
  // Permission must be requested directly from the user gesture.
  const permission = await Notification.requestPermission();
  if (permission !== "granted")
    throw Error("Les notifications n’ont pas été autorisées.");
  if (settings !== d || d.owner !== account()) return;
  const reg = await registration();
  await navigator.serviceWorker.ready;
  if (settings !== d || d.owner !== account()) return;
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe();
  const key = d.server.publicKey!;
  const bytes = Uint8Array.from(
    atob(
      key.replaceAll("-", "+").replaceAll("_", "/") +
        "=".repeat((4 - (key.length % 4)) % 4),
    ),
    (c) => c.charCodeAt(0),
  );
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytes,
  });
  if (settings !== d || d.owner !== account()) {
    await sub.unsubscribe().catch(() => {});
    return;
  }
  try {
    await request("/push/browser", "PUT", {
      expectedVersion: d.version,
      subscription: { endpoint: sub.endpoint, keys: sub.toJSON().keys },
    });
  } catch (e) {
    const status = await request<{ active: boolean }>("/push/browser").catch(
      () => null,
    );
    if (!status?.active) {
      await sub.unsubscribe().catch(() => {});
      throw e;
    }
  }
}
export async function notificationAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (owner !== account()) return;
  if (action === "notification-all" || action === "notification-unread") {
    filter = action === "notification-unread";
    paged = false;
    items = null;
    next = null;
    await prepareNotifications(render, true);
    return;
  }
  if (action === "notification-refresh" || action === "notification-more") {
    await prepareNotifications(render, true, action === "notification-more");
    return;
  }
  if (action === "notification-open") {
    await openNotification(target.dataset.id!);
    await prepareNotifications(render, true);
    return;
  }
  if (action === "notification-read-all") {
    const cutoff = through;
    await request("/notifications/read", "POST", { through: cutoff });
    if (owner !== account()) return;
    items?.forEach((n) => {
      if (BigInt(n.seq) <= BigInt(cutoff))
        n.readAt ??= new Date().toISOString();
    });
    await prepareNotifications(render, true);
    return;
  }
  if (action === "notification-settings-inline") {
    await loadSettings(true);
    return;
  }
  if (action === "notification-settings") {
    await loadSettings(false);
    return;
  }
  const d = settings;
  if (!d || d.busy || d.owner !== account()) return;
  if (action === "notification-device-refresh") {
    const browser = await request<typeof d.browser>("/push/browser");
    if (settings === d && d.owner === account()) {
      d.browser = browser;
      renderNotifications();
    }
    return;
  }
  if (action === "notification-reread") {
    const latest = await request<{ version: number }>(
      "/notifications/preferences",
    );
    if (settings === d) {
      d.version = latest.version;
      d.needsRead = false;
      d.error = "Version relue. Vérifie tes choix.";
      renderNotifications();
    }
    return;
  }
  capture();
  d.busy = true;
  d.error = "";
  renderNotifications();
  try {
    if (action === "notification-save") {
      await request("/notifications/preferences", "PUT", {
        expectedVersion: d.version,
        value: d.value,
      }).catch(async (e) => {
        const current = await request<{ value: Pref }>(
          "/notifications/preferences",
        ).catch(() => null);
        if (
          current &&
          Object.keys(d.value).every(
            (k) => current.value[k as keyof Pref] === d.value[k as keyof Pref],
          )
        )
          return;
        d.needsRead = true;
        throw e;
      });
      if (settings === d) {
        if (inline) await loadSettings(true);
        else closeNotifications();
        notify("Préférences enregistrées.");
      }
    } else if (action === "notification-device") {
      await device(d);
      if (settings === d) {
        await loadSettings();
        if (settings && settings.owner === d.owner) {
          settings.value.completed = d.value.completed;
          settings.value.failed = d.value.failed;
          settings.value.attention = d.value.attention;
          renderNotifications();
        }
      }
    } else if (action === "notification-test") {
      await request("/push/test", "POST", { operationId: d.testId });
      if (settings === d) {
        d.browser.lastTest = "pending";
        d.testId = crypto.randomUUID();
        notify(
          "Test mis en attente. L’acceptation ne garantit pas son affichage.",
        );
      }
    }
  } catch (e) {
    if (settings === d)
      d.error =
        e instanceof DOMException
          ? "Le navigateur n’a pas activé les alertes. Vérifie ses autorisations et sa connexion au service push."
          : e instanceof Error
            ? e.message
            : "Action indisponible.";
  } finally {
    if (settings === d) {
      d.busy = false;
      renderNotifications();
    }
  }
}
