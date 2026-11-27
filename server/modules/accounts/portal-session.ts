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
