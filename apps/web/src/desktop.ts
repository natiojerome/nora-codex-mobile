import { durablePlans } from "./durable-work.js";
import { fileControl, localFilePath } from "./chat-media.js";
import { fileExplorerControl } from "./workspace-file-controls.js";
import { navigationGroups, navigationHref } from "./navigation-groups.js";
import { executionLabel } from "./execution.js";
import { navigation } from "./catalog.js";
import { conversations, details, selection } from "./conversations.js";
import { state } from "./state.js";
import { preferences } from "./store.js";
import { href, route } from "./router.js";
import { icon } from "./design-kit.js";
import { esc, statuses } from "./ui.js";
function activeRoute() {
  const id = route().id;
  if (id === "S160") return "S159";
  if (id === "S158") return "S157";
  if (["S021", "S122", "S115", "S116", "S128"].includes(id)) return "S019";
  if (["S008", "S009", "S010", "S011", "S012"].includes(id)) return "S007";
  if (["S110", "S111", "S112", "S113"].includes(id)) return "S109";
  if (["S039", "S040"].includes(id)) return "S037";
  if (id === "S121") return "S055";
  return id;
}
export function desktopNavigation() {
  const active = activeRoute();
  const groups = navigationGroups;
  const recent = conversations.items.slice(0, 4);
  return `<aside class="desktop-sidebar" aria-label="Navigation desktop"><header class="desktop-identity"><span class="user-initial">${esc(preferences().name.slice(0, 1))}</span><div><small>Ton espace</small><strong>${esc(preferences().name)}</strong></div></header><nav aria-label="Menu principal desktop">${groups
    .map(
      ({ label: name, ids, kind }) =>
        `<section><h2>${esc(name)}</h2>${ids
          .map((id) => {
            const entry = navigation.find((n) => n[0] === id)!;
            return `<a href="${navigationHref(id)}" ${id === active ? 'aria-current="page"' : ""}>${icon(entry[2], 18)}<span>${esc(id === "S055" ? "Fournisseurs" : entry[1])}</span></a>`;
          })
          .join(
            "",
          )}${kind === "primary" && state.authenticated ? fileExplorerControl() : ""}</section>`,
    )
    .join(
      "",
    )}</nav>${recent.length ? `<section class="desktop-recent"><h2>À reprendre</h2>${recent.map((item) => `<a href="${href("S021", { session: item.id })}" title="${esc(item.title ?? item.prompt)}" ${active === "S019" && route().id !== "S019" && state.session === item.id ? 'aria-current="page"' : ""}>${icon("book", 15)}<span>${esc(item.title ?? item.prompt)}</span></a>`).join("")}</section>` : ""}<footer><a href="${href("S079")}" ${active === "S079" ? 'aria-current="page"' : ""}>${icon("sliders", 18)}Réglages</a><button data-action="${state.authenticated ? "logout" : "connection"}" aria-label="${state.authenticated ? "Déconnexion" : "Se connecter"}">${icon("lock", 18)}</button></footer></aside>`;
}
export function desktopContext() {
  if (!state.session) return "";
  const chosen = selection(),
    session = details.get(state.session);
  const items = state.missions
      .filter((m) => m.sessionId === state.session)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    last = items.at(-1);
  const plans = durablePlans.get(
    `${state.account?.account?.id ?? "owner"}:${state.session}`,
  )?.data;
  const current =
    plans?.current ??
    plans?.items.find((p) =>
      p.tasks.some((t) => !["done", "cancelled"].includes(t.status)),
    );
  const files = items
    .slice(-12)
    .reverse()
    .flatMap((m) =>
      Array.from(
        (m.result ?? "").matchAll(/\[([^\]]+)\]\((\/projects\/[^)]+)\)/g),
        (match) => {
          const path = localFilePath(match[2]!);
          return path
            ? fileControl(path, "Aperçu · " + match[1]!, m.sessionId)
            : "";
        },
      ),
    )
    .slice(0, 4);
  const provider =
    chosen?.provider === "chatgpt"
      ? "ChatGPT"
      : chosen?.provider === "openai-api"
        ? "OpenAI API"
        : chosen?.provider === "openrouter"
          ? "OpenRouter"
          : "Non communiqué";
  return `<aside class="desktop-context" aria-label="Contexte de la conversation"><h2>Cette conversation</h2>${session?.project ? `<section><h3>Projet</h3><a href="${href("S009", { project: session.project.id })}">${icon("folder", 16)}${esc(session.project.name)}</a></section>` : ""}${
    current
      ? `<section><h3>${esc(current.objective)}</h3>${current.tasks
          .filter((t) => !["done", "cancelled"].includes(t.status))
          .slice(0, 5)
          .map(
            (t) =>
              `<p>${t.status === "blocked" ? "À débloquer · " : ""}${esc(t.title)}</p>`,
          )
          .join(
            "",
          )}<button class="button text" data-action="work-open">Voir le plan</button></section>`
      : ""
  }${files.length ? `<section><h3>Fichiers cités</h3>${files.join("")}</section>` : ""}<section><details><summary>Moteur</summary><dl><dt>Fournisseur</dt><dd>${provider}</dd><dt>Modèle</dt><dd>${esc(chosen?.model ?? "Non communiqué")}</dd>${chosen?.effort ? `<dt>Raisonnement</dt><dd>${esc(chosen.effort)}</dd>` : ""}</dl></details><button class="button soft" data-action="model-open">${icon("cpu", 16)}Changer le modèle</button></section><section><h3>Suivi</h3><p>${items.length} demande${items.length > 1 ? "s" : ""} chargée${items.length > 1 ? "s" : ""}</p>${last ? `<span class="badge">${esc(statuses[last.status] ?? last.status)}</span><a href="${href("S039", { mission: last.id, session: state.session })}">${icon("activity", 16)}Dernière demande</a>` : ""}</section><section><h3>Ressources</h3>${fileExplorerControl()}<a href="${href("S113")}">${icon("spark", 16)}Prompts actifs de la conversation</a><a href="${href("S115")}">${icon("attach", 16)}Pièces jointes${state.attachments.length ? " · " + state.attachments.length : ""}</a><a href="${href("S116")}">${icon("sliders", 16)}Réglages de la conversation</a></section>${session ? `<p class="desktop-policy">Mode : ${esc(executionLabel())}</p>` : ""}</aside>`;
}
