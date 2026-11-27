import { icon as base } from "./assets/icons.js";
const paths = {
  agent: "M5 7h14v13H5ZM12 3v4M9 12h.1M15 12h.1M9 16h6M2 11v5M22 11v5",
  persona:
    "M8 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM4 21v-2a8 8 0 0 1 16 0v2M19 2v4M17 4h4",
  flow: "M3 3h6v6H3ZM15 15h6v6h-6ZM6 9v9h9M15 6h6M18 3v6",
  routine: "M4 5h16v16H4ZM8 2v6M16 2v6M4 11h16M9 15h6",
  queue: "M4 5h10M4 12h10M4 19h10M18 3v4M18 10v4M18 17v4",
};
export function icon(name, size = 20) {
  if (!paths[name]) return base(name, size);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
