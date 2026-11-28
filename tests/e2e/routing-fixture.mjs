import { matchPath } from "../../apps/web/dist/assets/route-paths.js";
export const fixturePath = (pathname) =>
  pathname === "/" || matchPath(pathname) ? "/index.html" : pathname;
// Independent URL inspection for resource identity assertions (not the app parser).
export function sessionInUrl(value) {
  const u = new URL(value),
    resource = /^\/conversations\/([0-9a-f-]{36})(?:\/|$)/i.exec(
      u.pathname,
    )?.[1];
  return (
    resource ??
    u.searchParams.get("conversation") ??
    new URLSearchParams(u.hash.split("?")[1]).get("session")
  );
}
