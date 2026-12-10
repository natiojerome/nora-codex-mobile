import { z } from "zod";
import type {
  AccountCredentials,
  DirectLoginResult,
} from "../../contracts/account.js";
const cookiePattern =
  /(?:^|,\s*)(__Host-nora_session|nora_session)=([A-Za-z0-9_-]{43})(?:;|$)/;
/** Short-lived BFF session. No cookie or password is returned to the browser or persisted. */
export class PortalSession {
  private cookie = "";
  constructor(
    private readonly origin: string,
    private readonly transport: typeof fetch,
  ) {}
  private async call(endpoint: string, method: string, body?: unknown) {
    const res = await this.transport(this.origin + endpoint, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        Origin: this.origin,
        "X-Nora-Request": "1",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (text.length > 32768) throw Error("Portal response too large");
    return { res, value: JSON.parse(text) as Record<string, unknown> };
  }
  async authenticate(
    input: AccountCredentials,
  ): Promise<DirectLoginResult | null> {
    const { res, value } = await this.call(
      "/api/auth/" + input.intent,
      "POST",
      {
        email: input.email,
        password: input.password,
        ...(input.intent === "register" ? { name: input.name ?? "" } : {}),
      },
    );
    if (!res.ok) {
      if (res.status === 429) return { status: "rate_limited" };
      if (res.status === 401) return { status: "auth_failed" };
      if (res.status === 400 && input.intent === "register") {
        const min =
          typeof value.error === "string"
            ? /Utilise au moins (\d+) caractères/.exec(value.error)?.[1]
            : undefined;
        return min
          ? { status: "weak_password", passwordMin: Number(min) }
          : { status: "registration_denied" };
      }
      return { status: "unavailable" };
    }
    const match = cookiePattern.exec(res.headers.get("set-cookie") ?? "");
    if (!match) throw Error("Missing portal session");
    const expected = this.origin.startsWith("https:")
      ? "__Host-nora_session"
      : "nora_session";
    if (match[1] !== expected) throw Error("Invalid session cookie");
    this.cookie = match[1] + "=" + match[2];
    return null;
  }
  async identity() {
    const { res, value } = await this.call("/api/me", "GET");
    if (!res.ok) throw Error("Account identity unavailable");
    const me = z
      .object({ user_id: z.string().uuid(), email: z.string().email() })
      .parse(value);
    return { id: me.user_id, email: me.email };
  }
  async approve(code: string) {
    const { res } = await this.call("/api/heart/device", "POST", {
      user_code: code,
      allow: true,
    });
    if (!res.ok) throw Error("Account authorization failed");
  }
  async enrollPrivateVault(token: string) {
    const response = await this.transport(
      this.origin + "/vault/private/enroll",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "X-Nora-Portal-Session": this.cookie.split("=").slice(1).join("="),
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw Error("Private vault enrollment rejected");
  }
  conversationsKey(installationId: string) {
    return this.serviceKey("conversations", installationId);
  }
  async serviceKey(
    name:
      "projects" | "memory" | "vault" | "conversations" | "library" | "wallets",
    installationId: string,
    purpose: "default" | "private" = "default",
  ) {
    const listed = await this.call("/api/services", "GET");
    const catalog = z
      .object({
        items: z.array(
          z.object({
            id: z.string().uuid(),
            slug: z.string(),
            route: z.string(),
            status: z.string(),
          }),
        ),
      })
      .parse(listed.value);
    if (!listed.res.ok) throw Error("Service catalog unavailable");
    const service = catalog.items.find(
      (v) => v.slug === name && v.route === "/" + name && v.status === "active",
    );
    if (!service) throw Error("Conversations unavailable");
    const label =
      "Nora " +
      name +
      " " +
      installationId +
      (purpose === "private" ? " private" : "");
    if (name === "library" || name === "wallets" || purpose === "private") {
      // A lost key-creation reply cannot be recovered as plaintext. Reconcile
      // only this installation's orphan grants before creating a replacement.
      let before: string | null = null;
      const cursors = new Set<string>(),
        orphanIds: string[] = [];
      do {
        const listedKeys = await this.call(
          "/api/keys" + (before ? "?before=" + encodeURIComponent(before) : ""),
          "GET",
        );
        if (!listedKeys.res.ok) throw Error("Key reconciliation unavailable");
        const page = z
          .object({
            items: z.array(
              z.object({
                id: z.uuid(),
                mcp_id: z.uuid(),
                label: z.string(),
                revoked_at: z.unknown().nullable(),
              }),
            ),
            next: z.uuid().nullable(),
          })
          .parse(listedKeys.value);
        for (const key of page.items)
          if (
            key.mcp_id === service.id &&
            key.label === label &&
            !key.revoked_at
          )
            orphanIds.push(key.id);
        before = page.next;
        if (before && (cursors.has(before) || cursors.size >= 20))
          throw Error("Key catalog incomplete");
        if (before) cursors.add(before);
      } while (before);
      for (const id of orphanIds) {
        const revoked = await this.call("/api/keys/" + id, "DELETE", {});
        if (!revoked.res.ok) throw Error("Orphan key could not be revoked");
      }
    }
    const issued = await this.call("/api/keys", "POST", {
      serviceId: service.id,
      label,
    });
    if (!issued.res.ok) throw Error("Service authorization failed");
    return z
      .object({
        id: z.string().uuid(),
        token: z.string().regex(/^nmc_[A-Za-z0-9_-]{43}$/),
      })
      .parse(issued.value);
  }
  async close() {
    if (!this.cookie) return;
    try {
      await this.call("/api/auth/logout", "POST", {});
    } catch {
      /* No credential or raw diagnostic is logged, even if logout is unreachable. */
    } finally {
      this.cookie = "";
    }
  }
}
