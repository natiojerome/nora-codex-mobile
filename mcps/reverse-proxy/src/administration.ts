import { z } from "zod";
import http from "node:http";
import {
  readdir,
  readFile,
  lstat,
  unlink,
  mkdir,
  open,
} from "node:fs/promises";
import path from "node:path";
import {
  AdminFailure,
  adminHash,
  atomicAdminFile,
  type AdminDriver,
} from "@nora/admin-core";
const hostname = z
  .string()
  .toLowerCase()
  .max(253)
  .regex(
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
  );
export const caddyAdminChange = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("upsert"),
    id: z.uuid().toLowerCase(),
    domain: hostname,
    upstreamPort: z.number().int().min(1024).max(65535),
  }),
  z.strictObject({ action: z.literal("delete"), id: z.uuid() }),
]);
type Site = { domain: string; upstreamPort: number };
type Route = Record<string, unknown>;
type State = { routes: Route[]; sites: Record<string, Site> };
function hosts(route: Route): string[] {
  return ((route.match ?? []) as { host?: string[] }[]).flatMap(
    (m) => m.host ?? [],
  );
}
function deepHosts(r: Route): string[] {
  return [
    ...hosts(r),
    ...((r.handle ?? []) as { routes?: Route[] }[]).flatMap((h) =>
      (h.routes ?? []).flatMap(deepHosts),
    ),
  ];
}
function canonical(id: string, s: Site): Route {
  return {
    "@id": "nora-admin-" + id,
    match: [{ host: [s.domain] }],
    handle: [
      {
        handler: "reverse_proxy",
        upstreams: [{ dial: "127.0.0.1:" + s.upstreamPort }],
      },
    ],
    terminal: true,
  };
}
function proxyOnly(route: Route, port: number): boolean {
  if (
    Object.keys(route).some(
      (k) => !["@id", "match", "handle", "terminal"].includes(k),
    ) ||
    (route.match as Record<string, unknown>[]).some((m) =>
      Object.keys(m).some((k) => k !== "host"),
    )
  )
    return false;
  const visit = (handlers: unknown[]): boolean =>
    handlers.length === 1 &&
    handlers.every((raw) => {
      const h = raw as Record<string, unknown>;
      return h.handler === "reverse_proxy" &&
        !Object.keys(h).some((k) => !["handler", "upstreams"].includes(k))
        ? adminHash(h.upstreams) === adminHash([{ dial: "127.0.0.1:" + port }])
        : h.handler === "subroute" &&
            !Object.keys(h).some((k) => !["handler", "routes"].includes(k)) &&
            Array.isArray(h.routes) &&
            (h.routes as Route[]).length === 1 &&
            (h.routes as Route[]).every(
              (r) => !r.match && visit(r.handle as unknown[]),
            );
    });
  return visit((route.handle ?? []) as unknown[]);
}
export class CaddyAdminDriver implements AdminDriver {
  constructor(
    private readonly options: {
      socket: string;
      serverId: string;
      directory: string;
      allowedUpstreamPorts: number[];
    },
  ) {}
  private api(
    method: string,
    route: string,
    body?: unknown,
    etag?: string,
  ): Promise<{ value: unknown; etag: string }> {
    return new Promise((resolve, reject) => {
      const text = body === undefined ? "" : JSON.stringify(body);
      const req = http.request(
        {
          socketPath: this.options.socket,
          path: route,
          method,
          headers: {
            ...(text
              ? {
                  "Content-Type": "application/json",
                  "Content-Length": Buffer.byteLength(text),
                }
              : {}),
            ...(etag ? { "If-Match": etag } : {}),
          },
          timeout: 12000,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (b: Buffer) => {
            size += b.length;
            if (size > 4000000) req.destroy(new AdminFailure("UNAVAILABLE"));
            else chunks.push(b);
          });
          res.on("error", reject);
          res.on("end", () => {
            if (res.statusCode === 412)
              return reject(new AdminFailure("CONFLICT"));
            if ((res.statusCode ?? 500) >= 400)
              return reject(
                new AdminFailure(
                  "INVALID",
                  "Caddy rejected the candidate configuration",
                ),
              );
            try {
              const raw = Buffer.concat(chunks).toString("utf8");
              resolve({
                value: raw ? JSON.parse(raw) : null,
                etag: String(res.headers.etag ?? ""),
              });
            } catch {
              reject(new AdminFailure("UNAVAILABLE"));
            }
          });
        },
      );
      req.on("error", reject);
      req.on("timeout", () => req.destroy(new AdminFailure("OUTCOME_UNKNOWN")));
      req.end(text);
    });
  }
  private routePath() {
    return (
      "/config/apps/http/servers/" +
      encodeURIComponent(this.options.serverId) +
      "/routes"
    );
  }
  private async snapshot() {
    const response = await this.api("GET", this.routePath());
    if (!Array.isArray(response.value) || !response.etag)
      throw new AdminFailure("UNAVAILABLE");
    const sites: Record<string, Site> = {};
    for (const name of await readdir(this.options.directory)) {
      if (!/^[a-f0-9-]{36}\.caddy$/.test(name))
        throw new AdminFailure(
          "CONFLICT",
          "Unexpected file in managed Caddy directory",
        );
      const file = path.join(this.options.directory, name),
        st = await lstat(file);
      if (!st.isFile() || st.isSymbolicLink()) throw new AdminFailure("DENIED");
      const text = await readFile(file, "utf8"),
        m =
          /^# nora-admin ([a-f0-9-]{36})\n([a-z0-9.-]+) \{\n  reverse_proxy 127\.0\.0\.1:(\d+)\n\}\n$/.exec(
            text,
          );
      if (!m || m[1] + ".caddy" !== name)
        throw new AdminFailure(
          "CONFLICT",
          "Managed Caddy file changed outside the service",
        );
      sites[m[1]!] = {
        domain: hostname.parse(m[2]),
        upstreamPort: Number(m[3]),
      };
    }
    const seen = new Set<string>();
    const routes = (response.value as Route[]).flatMap((r) => {
      const own = Object.entries(sites).find(([, s]) =>
        hosts(r).includes(s.domain),
      );
      if (!own) return [r];
      if (hosts(r).length !== 1 || !proxyOnly(r, own[1].upstreamPort))
        throw new AdminFailure(
          "CONFLICT",
          "Managed route changed outside the service",
        );
      if (seen.has(own[0])) throw new AdminFailure("CONFLICT");
      seen.add(own[0]);
      return [];
    });
    for (const id of Object.keys(sites))
      if (!seen.has(id))
        throw new AdminFailure(
          "OUTCOME_UNKNOWN",
          "Managed file has no runtime route: reconcile before applying",
        );
    return { state: { routes, sites } as State, etag: response.etag };
  }
  async read() {
    return (await this.snapshot()).state;
  }
  view(raw: unknown) {
    const s = raw as State;
    return {
      sites: Object.entries(s.sites).map(([id, value]) => ({
        id,
        ...value,
        persistent: true,
      })),
      existingDomains: [
        ...new Set([
          ...s.routes.flatMap(deepHosts),
          ...Object.values(s.sites).map((v) => v.domain),
        ]),
      ].sort(),
      allowedUpstreamPorts: this.options.allowedUpstreamPorts,
      scope: "managed-sites-only",
      certificateVerified: false,
    };
  }
  async target(raw: unknown, change: unknown) {
    const s = structuredClone(raw as State),
      c = caddyAdminChange.parse(change),
      old = s.sites[c.id];
    if (c.action === "upsert") {
      if (
        !this.options.allowedUpstreamPorts.includes(c.upstreamPort) ||
        [2019, 8787, 8788, 5432, 54329, 6379].includes(c.upstreamPort)
      )
        throw new AdminFailure(
          "DENIED",
          "Upstream port not allowed by operator policy",
        );
      if (
        Object.entries(s.sites).some(
          ([id, v]) => id !== c.id && v.domain === c.domain,
        )
      )
        throw new AdminFailure("CONFLICT");
      if (
        s.routes
          .flatMap(deepHosts)
          .some(
            (h) =>
              h === c.domain ||
              (h.startsWith("*.") && c.domain.endsWith(h.slice(1))),
          ) &&
        old?.domain !== c.domain
      )
        throw new AdminFailure(
          "DENIED",
          "Existing unmanaged hostname cannot be replaced",
        );
    } else if (!old) throw new AdminFailure("NOT_FOUND");

    delete s.sites[c.id];
    if (c.action === "upsert") {
      s.sites[c.id] = { domain: c.domain, upstreamPort: c.upstreamPort };
    }
    return s;
  }
  private async files(s: State) {
    await mkdir(this.options.directory, { recursive: true, mode: 0o755 });
    for (const name of await readdir(this.options.directory)) {
      const id = name.slice(0, -6);
      if (!s.sites[id]) await unlink(path.join(this.options.directory, name));
    }
    for (const [id, v] of Object.entries(s.sites))
      await atomicAdminFile(
        path.join(this.options.directory, id + ".caddy"),
        `# nora-admin ${id}\n${v.domain} {\n  reverse_proxy 127.0.0.1:${v.upstreamPort}\n}\n`,
        0o644,
      );
    const f = await open(this.options.directory, "r");
    try {
      await f.sync();
    } finally {
      await f.close();
    }
  }
  async write(before: unknown, target: unknown) {
    for (const site of Object.values((target as State).sites))
      if (
        !this.options.allowedUpstreamPorts.includes(site.upstreamPort) ||
        [2019, 8787, 8788, 5432, 54329, 6379].includes(site.upstreamPort)
      )
        throw new AdminFailure("DENIED");
    const current = await this.snapshot();
    if (adminHash(current.state) !== adminHash(before))
      throw new AdminFailure("CONFLICT");
    await this.files(target as State);
    try {
      await this.api(
        "PATCH",
        this.routePath(),
        [
          ...Object.entries((target as State).sites)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([id, v]) => canonical(id, v)),
          ...(target as State).routes,
        ],
        current.etag,
      );
    } catch (e) {
      if (e instanceof AdminFailure && ["CONFLICT", "INVALID"].includes(e.code))
        await this.files(before as State);
      throw e;
    }
  }
}
