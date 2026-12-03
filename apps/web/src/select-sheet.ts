import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
import { state } from "./state.js";

// Native values remain the form contract; the sheet is their accessible visual control.
let sheet: HTMLDialogElement;
let source: HTMLSelectElement | null = null;
let origin = "",
  fingerprint = "",
  owner = "";
const identity = () => state.account?.account?.id ?? "";
const signature = (s: HTMLSelectElement) => s.innerHTML;
const disabled = (s: HTMLSelectElement) => s.matches(":disabled");
const title = (s: HTMLSelectElement) => {
  if (s.getAttribute("aria-label")) return s.getAttribute("aria-label")!;
  const label = s.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
  label
    ?.querySelectorAll("select,.select-control,button")
    .forEach((n) => n.remove());
  return label?.textContent?.trim() || "Choisir une option";
};
const optionText = (s: HTMLSelectElement, text: string) => {
  if (s.name !== "effort" && !s.id.includes("effort")) return text;
  return (
    (
      {
        low: "Rapide",
        medium: "Équilibré",
        high: "Approfondi",
        xhigh: "Très approfondi",
      } as Record<string, string>
    )[text] ?? text
  );
};
function synchronize(s: HTMLSelectElement) {
  const b = s.parentElement?.querySelector<HTMLButtonElement>(
    ":scope > .select-trigger",
  );
  if (!b) return;
  const text = optionText(s, s.selectedOptions[0]?.label ?? "Choisir");
  if (b.querySelector(".select-value")?.textContent !== text)
    b.querySelector(".select-value")!.textContent = text;
  if (b.disabled !== disabled(s)) b.disabled = disabled(s);
  const label = title(s) + " : " + text;
  if (b.getAttribute("aria-label") !== label)
    b.setAttribute("aria-label", label);
}
export function prepareSelects(root: ParentNode) {
  root
    .querySelectorAll<HTMLSelectElement>("select:not([multiple])")
    .forEach((s) => {
      if (!s.parentElement?.classList.contains("select-control")) {
        const wrapper = document.createElement("span");
        wrapper.className = "select-control";
        if (s.id || s.name) wrapper.dataset.key = "select:" + (s.id || s.name);
        s.replaceWith(wrapper);
        wrapper.append(s);
        s.classList.add("select-native");
        s.tabIndex = -1;
        s.setAttribute("aria-hidden", "true");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "select-trigger";
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-expanded", "false");
        button.innerHTML =
          '<span class="select-value"></span>' + icon("chevron", 16);
        wrapper.append(button);
      }
      synchronize(s);
    });
}
function valid() {
  return (
    !!source?.isConnected &&
    !disabled(source) &&
    identity() === owner &&
    location.pathname + location.search === origin &&
    signature(source) === fingerprint &&
    (!source.closest("dialog") || source.closest("dialog")!.open)
  );
}
function close(restore = true) {
  const button =
    source?.parentElement?.querySelector<HTMLButtonElement>(".select-trigger");
  source = null;
  if (sheet?.open) sheet.close();
  button?.setAttribute("aria-expanded", "false");
  if (restore && button?.isConnected && !button.disabled) button.focus();
}
function rows(query = "") {
  if (!source) return;
  const s = source;
  const options = Array.from(s.options)
    .map((o, index) => ({ o, index }))
    .filter(
      ({ o }) =>
        !o.hidden &&
        !o.closest("optgroup")?.hidden &&
        o.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    );
  sheet.querySelector(".select-options")!.innerHTML = options.length
    ? options
        .map(({ o, index }) => {
          const group = o.closest("optgroup");
          return `<label class="sheet-choice"><input type="radio" name="select-option" value="${index}" ${o.selected ? "checked" : ""} ${o.disabled || group?.disabled ? "disabled" : ""}><span class="choice-copy"><strong>${esc(optionText(s, o.label))}</strong>${group ? `<small>${esc(group.label)}</small>` : ""}</span><span class="choice-tick">${icon("check", 16)}</span></label>`;
        })
        .join("")
    : '<p class="empty-state">Aucun résultat.</p>';
}
function open(s: HTMLSelectElement) {
  if (disabled(s)) return;
  close(false);
  source = s;
  origin = location.pathname + location.search;
  owner = identity();
  fingerprint = signature(s);
  sheet.innerHTML = `<header class="panel-head"><h2>${esc(title(s))}</h2><button type="button" class="iconbutton" data-select-close aria-label="Fermer">${icon("close", 20)}</button></header>${s.options.length > 8 ? '<div class="select-toolbar"><input type="search" aria-label="Rechercher une option" placeholder="Rechercher…" autocomplete="off"></div>' : ""}<div class="select-scroll"><fieldset class="select-options" aria-label="${esc(title(s))}"></fieldset></div>`;
  rows();
  sheet.setAttribute("aria-label", title(s));
  s.parentElement
    ?.querySelector(".select-trigger")
    ?.setAttribute("aria-expanded", "true");
  sheet.showModal();
  (
    sheet.querySelector<HTMLInputElement>('input[type="search"]') ??
    sheet.querySelector<HTMLInputElement>("input:checked:not(:disabled)") ??
    sheet.querySelector<HTMLInputElement>("input:not(:disabled)") ??
    sheet.querySelector<HTMLButtonElement>("button")
  )?.focus();
}
function choose(input: HTMLInputElement) {
  if (!source) return;
  if (!valid()) {
    close(false);
    return;
  }
  const s = source!,
    option = s.options[Number(input.value)];
  if (!option || option.disabled || option.closest("optgroup")?.disabled)
    return;
  const changed = s.selectedIndex !== option.index;
  s.selectedIndex = option.index;
  synchronize(s);
  close();
  if (changed) s.dispatchEvent(new Event("change", { bubbles: true }));
}
export function initSelectSheets() {
  sheet = document.createElement("dialog");
  sheet.id = "select-sheet";
  sheet.setAttribute("aria-label", "Choisir une option");
  document.body.append(sheet);
  document.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const trigger = target?.closest(".select-trigger");
      if (!trigger) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const s =
        trigger.parentElement?.querySelector<HTMLSelectElement>("select");
      if (s) open(s);
    },
    true,
  );
  sheet.addEventListener("click", (e) => {
    e.stopPropagation();
    if (
      e.target instanceof HTMLInputElement &&
      e.target.name === "select-option"
    ) {
      choose(e.target);
      return;
    }
    if (
      (e.target as Element).closest("[data-select-close]") ||
      e.target === sheet
    )
      close();
  });
  sheet.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  });
  sheet.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  sheet.addEventListener("input", (e) => {
    e.stopPropagation();
    const input = e.target as HTMLInputElement;
    if (input.type === "search") rows(input.value);
  });
  sheet.addEventListener("change", (e) => {
    e.stopPropagation();
    const input = e.target as HTMLInputElement;
    if (input.name !== "select-option") return;
    choose(input);
  });
  document.addEventListener(
    "change",
    (e) => {
      if (e.target instanceof HTMLSelectElement) synchronize(e.target);
    },
    true,
  );
  document.addEventListener(
    "invalid",
    (e) => {
      if (
        e.target instanceof HTMLSelectElement &&
        e.target.classList.contains("select-native")
      ) {
        e.preventDefault();
        open(e.target);
      }
    },
    true,
  );
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (source && !valid()) close(false);
      prepareSelects(document);
    });
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "disabled",
      "selected",
      "label",
      "open",
      "hidden",
      "value",
    ],
  });
  window.addEventListener("popstate", () => close(false));
  prepareSelects(document);
}
