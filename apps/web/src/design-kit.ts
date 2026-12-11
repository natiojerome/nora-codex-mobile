import { icon as baseIcon, iconNames as baseNames } from "./icons.js";
export { brand } from "./identity.js";
const paths: Record<string, string> = {
  collaborators:
    "M8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M2 21v-4a6 6 0 0 1 12 0v4M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v3",
  checklist: "m3 6 1 1 2-2M9 6h12M3 12l1 1 2-2M9 12h12M3 18l1 1 2-2M9 18h12",
  wallet: "M3 5h16v15H3z M3 5V3h14 M15 10h6v5h-6z M18 12h.01",
  film: "M4 3h16v18H4ZM8 3v18M16 3v18M4 7h4M4 12h4M4 17h4M16 7h4M16 12h4M16 17h4",
  "file-text":
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h6",
  "chevron-left": "m15 6-6 6 6 6",
  "zoom-in":
    "M21 21l-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M8 11h6m-3-3v6",
  "zoom-out": "M21 21l-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M8 11h6",
  external: "M14 3h7v7m0-7L10 14M10 3H3v18h18v-7",
  expand: "M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5",

  terminal: "M3 4h18v16H3ZM7 8l4 4-4 4M13 16h4",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 21h6M10 2h4",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  settings:
    "M9.5 2h5l.6 2.4 2.1 1.2 2.4-.7 2.5 4.2-1.8 1.7v2.4l1.8 1.7-2.5 4.2-2.4-.7-2.1 1.2-.6 2.4h-5l-.6-2.4-2.1-1.2-2.4.7-2.5-4.2 1.8-1.7v-2.4L1.9 9l2.5-4.2 2.4.7 2.1-1.2ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  sliders: "M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M9 15v6",

  "folder-write": "M3 7V5h6l2 2h10v7M3 7v12h8m3-1 5-5 2 2-5 5h-2Z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  bolt: "m13 2-9 12h7l-1 8 10-13h-7Z",
  back: "M19 12H5m6-6-6 6 6 6",
  shield: "m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6Zm-4 9 3 3 5-6",
  memory:
    "M12 4a4 4 0 0 0-7 3 4 4 0 0 0-1 7 4 4 0 0 0 8 3V4Zm0 0a4 4 0 0 1 7 3 4 4 0 0 1 1 7 4 4 0 0 1-8 3M8 8v4M16 8v4M7 16h2M15 16h2",
  persona:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 10h.01M16 10h.01M8 15c2 2 6 2 8 0",
  puzzle:
    "M4 4h5V3a2 2 0 0 1 4 0v1h5v5h1a2 2 0 0 1 0 4h-1v5h-5v-1a2 2 0 0 0-4 0v1H4v-5H3a2 2 0 0 1 0-4h1Z",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z",
  book: "M4 4h16v12H9l-5 4ZM8 8h8M8 12h5",
  team: "M5 7h14v13H5ZM9 3h6M12 3v4M2 11v5M22 11v5M8 12h1M15 12h1M9 16h6",
  quote: "M4 6h6v7H6v5H3v-6ZM14 6h6v7h-4v5h-3v-6Z",
  plug: "M8 3v5M16 3v5M6 8h12v4a6 6 0 0 1-12 0ZM12 18v4",
};
export const iconNames = [...new Set([...baseNames, ...Object.keys(paths)])];
export function icon(name = "file", size = 24) {
  const path = paths[name];
  return path
    ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
    : baseIcon(name, size);
}
