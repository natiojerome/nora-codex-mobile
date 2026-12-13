import { z } from "zod";
import { isIP } from "node:net";
import {
  command,
  AdminFailure,
  adminHash,
  type AdminDriver,
  type Command,
} from "@nora/admin-core";
interface Rule {
  id: string;
  port: number;
  protocol: "tcp" | "udp";
  decision: "allow" | "deny";
  source: string;
  activeCopies: number;
}
interface State {
  active: boolean;
  unmanaged: string[];
  rules: Rule[];
}
export const ufwAdminChange = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("upsert"),
    id: z.uuid().toLowerCase(),
    port: z.number().int().min(1).max(65535),
    protocol: z.enum(["tcp", "udp"]),
    decision: z.enum(["allow", "deny"]),
    source: z.string().max(80),
  }),
  z.strictObject({ action: z.literal("delete"), id: z.uuid().toLowerCase() }),
]);
function source(raw: string) {
  if (isIP(raw) === 4) raw += "/32";
  if (raw === "any") return raw;
  const parts = raw.split("/");
  if (parts.length !== 2 || isIP(parts[0]!) !== 4 || !/^\d+$/.test(parts[1]!))
    throw new AdminFailure("INVALID", "Use any or an IPv4 CIDR");
  const bits = Number(parts[1]);
  if (bits < 1 || bits > 32) throw new AdminFailure("INVALID");
  const n = parts[0]!.split(".").reduce((n, x) => (n << 8n) + BigInt(x), 0n),
    mask = ((1n << 32n) - 1n) ^ ((1n << BigInt(32 - bits)) - 1n),
    network = n & mask;
  return (
    [24n, 16n, 8n, 0n].map((b) => Number((network >> b) & 255n)).join(".") +
    "/" +
    bits
  );
}
function tokens(line: string) {
  return (line.match(/'[^']*'|"[^"]*"|\S+/g) ?? []).map((s) =>
    s.replace(/^['"]|['"]$/g, ""),
  );
}
export class UfwAdminDriver implements AdminDriver {
  constructor(
    private readonly options: { protectedPorts: number[]; ipv6: boolean },
    private readonly run: Command = command,
  ) {}
  private args(r: Rule) {
    return [
      r.decision,
      "in",
      "proto",
      r.protocol,
      "from",
      r.source,
      "to",
      "any",
      "port",
      String(r.port),
      "comment",
      "nora-admin:" + r.id,
    ];
  }
  async read(): Promise<State> {
    const status = await this.run("/usr/sbin/ufw", ["status", "numbered"]),
      added = await this.run("/usr/sbin/ufw", ["show", "added"]);
    if (!/^Status: (active|inactive)$/m.test(status))
      throw new AdminFailure("UNAVAILABLE");
    const active = /^Status: active$/m.test(status),
      rules: Rule[] = [],
      unmanaged: string[] = [];
    for (const line of added.split("\n").filter((l) => l.startsWith("ufw "))) {
      const t = tokens(line),
        comment = t[t.indexOf("comment") + 1];
      if (!comment?.startsWith("nora-admin:")) {
        unmanaged.push(line);
        continue;
      }
      const id = z.uuid().parse(comment.slice(11)),
        decision = z.enum(["allow", "deny"]).parse(t[1]),
        compact = t.find((x) => /^\d+\/(tcp|udp)$/.test(x)),
        port = compact
          ? Number(compact.split("/")[0])
          : Number(t[t.indexOf("port") + 1]),
        protocol = z
          .enum(["tcp", "udp"])
          .parse(compact ? compact.split("/")[1] : t[t.indexOf("proto") + 1]),
        src = t.includes("from") ? source(t[t.indexOf("from") + 1]!) : "any";
      if (
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535 ||
        rules.some((r) => r.id === id)
      )
        throw new AdminFailure("CONFLICT");
      const activeCopies = status
        .split("\n")
        .filter((l) => l.includes("nora-admin:" + id)).length;
      rules.push({ id, port, protocol, decision, source: src, activeCopies });
    }
    return {
      active,
      unmanaged,
      rules: rules.sort((a, b) => a.id.localeCompare(b.id)),
    };
  }
  view(raw: unknown) {
    const s = raw as State;
    return {
      active: s.active,
      rules: s.rules,
      unmanagedRuleCount: s.unmanaged.length,
      unmanagedPortRanges: this.reserved(s.unmanaged),
      allowedSources: "any or IPv4 address/CIDR",
      protectedPorts: this.options.protectedPorts,
      scope:
        "managed-inbound-rules-only; explicit existing ports and ranges are protected",
      exposureVerified: false,
    };
  }
  private available(s: State, id: string, port: number) {
    if (s.rules.some((r) => r.id !== id && r.port === port))
      throw new AdminFailure(
        "DENIED",
        "Port already belongs to another managed rule",
      );
    if (this.reserved(s.unmanaged).some((r) => port >= r.from && port <= r.to))
      throw new AdminFailure(
        "DENIED",
        "Explicit port or range belongs to an unmanaged rule",
      );
  }
  private reserved(unmanaged: readonly string[]) {
    const ranges: { from: number; to: number }[] = [];
    for (const line of unmanaged) {
      const values = tokens(line),
        comment = values.indexOf("comment"),
        parts = comment < 0 ? values : values.slice(0, comment);
      for (const token of parts) {
        if (!/^\d+(?::\d+)?(?:,\d+(?::\d+)?)*(?:\/(?:tcp|udp))?$/.test(token))
          continue;
        for (const range of token.replace(/\/(tcp|udp)$/, "").split(",")) {
          const [low, high] = range.split(":").map(Number);
          ranges.push({ from: low!, to: (high ?? low)! });
        }
      }
    }
    return ranges;
  }
  private consistent(r: Rule) {
    if (r.activeCopies !== (r.source === "any" && this.options.ipv6 ? 2 : 1))
      throw new AdminFailure(
        "CONFLICT",
        "Reconcile the configured and active rule copies",
      );
  }
  async target(raw: unknown, input: unknown) {
    const s = structuredClone(raw as State),
      c = ufwAdminChange.parse(input);
    if (!s.active)
      throw new AdminFailure("DENIED", "UFW must already be active");
    const old = s.rules.find((r) => r.id === c.id);
    if (old) this.consistent(old);
    if (old && this.options.protectedPorts.includes(old.port))
      throw new AdminFailure("DENIED");
    s.rules = s.rules.filter((r) => r.id !== c.id);
    if (c.action === "upsert") {
      if (this.options.protectedPorts.includes(c.port))
        throw new AdminFailure(
          "DENIED",
          "SSH and administration ports are protected",
        );
      this.available(s, c.id, c.port);
      const src = source(c.source);
      s.rules.push({
        id: c.id,
        port: c.port,
        protocol: c.protocol,
        decision: c.decision,
        source: src,
        activeCopies: src === "any" && this.options.ipv6 ? 2 : 1,
      });
    } else if (!old) throw new AdminFailure("NOT_FOUND");
    s.rules.sort((a, b) => a.id.localeCompare(b.id));
    return s;
  }
  async write(beforeRaw: unknown, targetRaw: unknown) {
    const before = beforeRaw as State,
      target = targetRaw as State;
    if (adminHash(await this.read()) !== adminHash(before))
      throw new AdminFailure("CONFLICT");
    const ids = new Set([
      ...before.rules.map((r) => r.id),
      ...target.rules.map((r) => r.id),
    ]);
    const changed = [...ids].filter(
      (id) =>
        adminHash(before.rules.find((r) => r.id === id) ?? null) !==
        adminHash(target.rules.find((r) => r.id === id) ?? null),
    );
    if (changed.length > 1) throw new AdminFailure("DENIED");
    for (const id of changed) {
      const old = before.rules.find((r) => r.id === id),
        next = target.rules.find((r) => r.id === id);
      if (
        !before.active ||
        [old, next].some(
          (r) => r && this.options.protectedPorts.includes(r.port),
        )
      )
        throw new AdminFailure("DENIED");
      if (old) this.consistent(old);
      if (next) this.available(before, id, next.port);
      const sameKey =
        old &&
        next &&
        old.port === next.port &&
        old.protocol === next.protocol &&
        old.source === next.source;
      if (sameKey) {
        // UFW replaces action/comment in place for an otherwise identical tuple.
        // Never delete afterwards: that would remove the newly updated rule.
        if (old.decision !== next.decision)
          await this.run("/usr/sbin/ufw", this.args(next));
      } else {
        // Preserve the previous restriction until the replacement exists.
        if (next) await this.run("/usr/sbin/ufw", this.args(next));
        if (old)
          await this.run("/usr/sbin/ufw", [
            "--force",
            "delete",
            ...this.args(old),
          ]);
      }
    }
  }
}
