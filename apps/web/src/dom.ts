import { prepareSelects } from "./select-sheet.js";
// Patch existing nodes so polling preserves focus, scroll, decoded images and form state.
function key(node: Node): string | null {
  if (!(node instanceof Element)) return null;
  return (
    node.id ||
    node.getAttribute("data-key") ||
    (node.matches("article[data-mission]")
      ? node.getAttribute("data-mission") + ":" + node.className
      : null)
  );
}
function compatible(a: Node, b: Node) {
  return (
    a.nodeType === b.nodeType && a.nodeName === b.nodeName && key(a) === key(b)
  );
}
function patch(a: Node, b: Node) {
  if (a.nodeType === Node.TEXT_NODE) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  if (!(a instanceof Element) || !(b instanceof Element)) return;
  const focused = a === document.activeElement;
  const open =
    a instanceof HTMLDetailsElement && a.hasAttribute("data-preserve-open")
      ? a.open
      : undefined;
  const oldValue = a.getAttribute("value");
  for (const attr of Array.from(a.attributes))
    if (!b.hasAttribute(attr.name)) a.removeAttribute(attr.name);
  for (const attr of Array.from(b.attributes))
    if (a.getAttribute(attr.name) !== attr.value)
      a.setAttribute(attr.name, attr.value);
  if (open !== undefined && a instanceof HTMLDetailsElement) a.open = open;
  if (a instanceof HTMLTextAreaElement && b instanceof HTMLTextAreaElement) {
    if (!focused && a.value !== b.value) a.value = b.value;
    return;
  }
  if (a instanceof HTMLInputElement && b instanceof HTMLInputElement) {
    if (!focused && oldValue !== b.getAttribute("value")) a.value = b.value;
    // The live value belongs to the user; controlled fields are updated by their action.
    return;
  }
  reconcile(a, b);
}
function reconcile(parent: Node, next: Node) {
  const old = Array.from(parent.childNodes),
    keyed = new Map(old.filter((n) => key(n)).map((n) => [key(n), n]));
  let cursor = parent.firstChild;
  for (const fresh of Array.from(next.childNodes)) {
    const wanted = key(fresh),
      candidate = wanted ? keyed.get(wanted) : cursor;
    if (candidate && compatible(candidate, fresh)) {
      if (candidate !== cursor) parent.insertBefore(candidate, cursor);
      patch(candidate, fresh);
      cursor = candidate.nextSibling;
    } else {
      parent.insertBefore(fresh, cursor);
    }
  }
  while (cursor) {
    const after = cursor.nextSibling;
    parent.removeChild(cursor);
    cursor = after;
  }
}
export function applyHtml(root: Element, markup: string) {
  const template = document.createElement("template");
  template.innerHTML = markup;
  prepareSelects(template.content);
  reconcile(root, template.content);
}
