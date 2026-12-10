import {
  isRequiredMcpService,
  requiredMcpServices,
} from "../../contracts/mcp-services.js";
import { readdir } from "node:fs/promises";
import { PortalSession } from "./portal-session.js";
import type {
  AccountCredentials,
  DirectLoginResult,
} from "../../contracts/account.js";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, open, readFile, rename, lstat, unlink } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type {
  AccountAccess,
  AccountState,
  LoginFlow,
  LoginResult,
} from "../../contracts/account.js";
const identity = z.object({ id: z.string().uuid(), email: z.string().email() });
const service = z.strictObject({
  url: z.string().url(),
  token: z.string().min(32).max(512),
});
const saved = z.strictObject({
  version: z.union([z.literal(1), z.literal(2)]),
  installationId: z.string().uuid(),
  server: z.string().url(),
  account: identity.optional(),
  disconnected: z
    .array(
      z.enum([
        "memory",
        "projects",
        "vault",
        "conversations",
        "library",
        "wallets",
      ]),
    )
    .optional(),
  services: z
    .object({
      memory: service.optional(),
      projects: service.optional(),
      vault: service.optional(),
      conversations: service.optional(),
      library: service.optional(),
      wallets: service.optional(),
    })
    .optional(),
});
type Saved = z.infer<typeof saved>;
interface Pending {
  browser: string;
  code: string;
  expires: number;
  next: number;
  interval: number;
  busy: boolean;
  cancelled?: boolean;
  expectedAccount?: string;
  result?: LoginResult;
}
/** First-party device flow: portal passwords and MCP credentials stay server-side. */
export class DeviceAccount implements AccountAccess {
  private data!: Saved;
  private flows = new Map<string, Pending>();
  private binding = false;
  private connecting = false;
  constructor(
    private readonly folder: string,
    private readonly server = "https://mcps.natio.re",
    private readonly transport: typeof fetch = fetch,
    private readonly clock = Date.now,
  ) {
    const u = new URL(server);
    if (
      u.origin !== server ||
      (u.protocol !== "https:" &&
        !(u.protocol === "http:" && u.hostname === "127.0.0.1"))
    )
      throw Error("Trusted HTTPS authority required");
  }
  async init() {
    await mkdir(this.folder, { recursive: true, mode: 0o700 });
    const dir = await lstat(this.folder);
    if (
      !dir.isDirectory() ||
      dir.isSymbolicLink() ||
      dir.mode & 0o077 ||
      dir.uid !== process.getuid?.()
    )
      throw Error("Private account directory required");
    try {
      const s = await lstat(this.file());
      if (
        !s.isFile() ||
        s.isSymbolicLink() ||
        s.mode & 0o077 ||
        s.uid !== process.getuid?.()
      )
        throw Error("Private account file required");
      this.data = saved.parse(JSON.parse(await readFile(this.file(), "utf8")));
      if (
        this.data.server !== this.server ||
        Boolean(this.data.account) !== Boolean(this.data.services)
      )
        throw Error("Account configuration mismatch");
      if (this.data.services) this.validateServices(this.data.services);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.data = {
        version: 1,
        installationId: randomUUID(),
        server: this.server,
      };
      await this.persist(this.data);
    }
  }
  async disconnectService(
    name:
      "projects" | "memory" | "conversations" | "vault" | "library" | "wallets",
  ) {
    if (isRequiredMcpService(name)) return { status: "required" };
    if (this.connecting || this.binding || !this.data.services)
      return { status: "unavailable" };
    this.connecting = true;
    try {
      const services = { ...this.data.services };
      delete services[name];
      const next = {
        ...this.data,
        services,
        disconnected: [...new Set([...(this.data.disconnected ?? []), name])],
      };
      await this.persist(next);
      this.data = next;
      return { status: "disconnected" };
    } finally {
      this.connecting = false;
    }
  }
  async verifyPassword(password: string) {
    if (!this.data.account) return false;
    const portal = new PortalSession(this.server, this.transport);
    try {
      if (
        await portal.authenticate({
          intent: "login",
          email: this.data.account.email,
          password,
        })
      )
        return false;
      return (await portal.identity()).id === this.data.account.id;
    } finally {
      await portal.close();
    }
  }
  async privateVaultConnection(password: string) {
    if (this.connecting || !this.data.account) throw Error("Account required");
    this.connecting = true;
    const portal = new PortalSession(this.server, this.transport);
    try {
      if (
        await portal.authenticate({
          intent: "login",
          email: this.data.account.email,
          password,
        })
      )
        throw Error("Authentication rejected");
      if ((await portal.identity()).id !== this.data.account.id)
        throw Error("Wrong account");
      const key = await portal.serviceKey(
        "vault",
        this.data.installationId,
        "private",
      );
      await portal.enrollPrivateVault(key.token);
      return { url: this.server + "/vault", token: key.token };
    } finally {
      await portal.close();
      this.connecting = false;
    }
  }
  async reconnectService(
    name:
      "projects" | "memory" | "conversations" | "vault" | "library" | "wallets",
    password: string,
  ) {
    if (
      this.connecting ||
      this.binding ||
      !this.data.account ||
      !this.data.services
    )
      return { status: "unavailable" };
    this.connecting = true;
    const portal = new PortalSession(this.server, this.transport);
    try {
      const rejected = await portal.authenticate({
        intent: "login",
        email: this.data.account.email,
        password,
      });
      if (rejected) return rejected;
      if ((await portal.identity()).id !== this.data.account.id)
        return { status: "wrong_account" };
      const key = await portal.serviceKey(name, this.data.installationId);
      const next = {
        ...this.data,
        services: {
          ...this.data.services,
          [name]: { url: this.server + "/" + name, token: key.token },
        },
        disconnected: (this.data.disconnected ?? []).filter((s) => s !== name),
      };
      this.validateServices(next.services);
      await this.persist(next);
      this.data = next;
      return { status: "connected" };
    } catch {
      return { status: "unavailable" };
    } finally {
      await portal.close();
      this.connecting = false;
    }
  }
  static async service(
    folder: string,
    name: "projects" | "conversations" | "memory" | "library" | "wallets",
  ) {
    return (await this.binding(folder, name))?.credential ?? null;
  }
  static async accounts(folder: string) {
    const primary = saved.parse(
      JSON.parse(
        await readFile(path.join(folder, "installation.json"), "utf8"),
      ),
    );
    const accounts = primary.account ? [primary.account] : [];
    try {
      for (const entry of await readdir(path.join(folder, "profiles"), {
        withFileTypes: true,
      })) {
        if (!entry.isDirectory() || !z.uuid().safeParse(entry.name).success)
          continue;
        const target = await this.profileFolder(folder, entry.name);
        if (!target) continue;
        const value = saved.parse(
          JSON.parse(
            await readFile(path.join(target, "installation.json"), "utf8"),
          ),
        );
        if (value.account) accounts.push(value.account);
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    return accounts;
  }
  static async profileFolder(
    folder: string,
    accountId: string,
  ): Promise<string | null> {
    z.uuid().parse(accountId);
    const primary = saved.parse(
      JSON.parse(
        await readFile(path.join(folder, "installation.json"), "utf8"),
      ),
    );
    const target =
      primary.account?.id === accountId
        ? folder
        : path.join(folder, "profiles", accountId);
    try {
      const info = await lstat(target),
        file = await lstat(path.join(target, "installation.json"));
      if (
        !info.isDirectory() ||
        info.isSymbolicLink() ||
        info.mode & 0o077 ||
        !file.isFile() ||
        file.isSymbolicLink() ||
        file.mode & 0o077 ||
        file.uid !== info.uid
      )
        throw Error("Private profile required");
      const value = saved.parse(
        JSON.parse(
          await readFile(path.join(target, "installation.json"), "utf8"),
        ),
      );
      return value.account?.id === accountId ? target : null;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  static async binding(
    folder: string,
    name: "projects" | "conversations" | "memory" | "library" | "wallets",
    accountId?: string,
  ) {
    const selected = accountId
      ? await DeviceAccount.profileFolder(folder, accountId)
      : folder;
    if (!selected) return null;
    folder = selected;
    const dir = await lstat(folder),
      file = path.join(folder, "installation.json"),
      info = await lstat(file);
    if (
      !dir.isDirectory() ||
      dir.isSymbolicLink() ||
      dir.mode & 0o077 ||
      !info.isFile() ||
      info.isSymbolicLink() ||
      info.mode & 0o077 ||
      info.uid !== dir.uid
    )
      throw Error("Private account state required");
    const value = saved.parse(JSON.parse(await readFile(file, "utf8")));
    const credential = value.services?.[name];
    if (!credential) return null;
    const url = new URL(credential.url);
    if (
      value.server !== "https://mcps.natio.re" ||
      url.origin !== value.server ||
      url.pathname !== "/" + name ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    )
      throw Error("Invalid MCP service URL");
    if (!value.account) throw Error("Account binding required");
    return { accountId: value.account.id, credential };
  }
  private file() {
    return path.join(this.folder, "installation.json");
  }
  private async persist(data: Saved) {
    const temp = this.file() + "." + randomBytes(12).toString("hex");
    const f = await open(temp, "wx", 0o600);
    try {
      await f.writeFile(
        JSON.stringify({
          ...data,
          version: data.services?.library ? 2 : data.version,
        }),
      );
      await f.sync();
    } finally {
      await f.close();
    }
    try {
      await rename(temp, this.file());
      const d = await open(this.folder, "r");
      try {
        await d.sync();
      } finally {
        await d.close();
      }
    } finally {
      await unlink(temp).catch(() => {});
    }
  }
  state(): AccountState {
    return {
      required: true,
      configured: !!this.data.account,
      server: this.server,
      ...(this.data.account
        ? {
            account: { ...this.data.account },
            services: Object.keys(this.data.services!),
          }
        : {}),
    };
  }
  credential(
    name:
      "projects" | "conversations" | "memory" | "library" | "wallets" | "vault",
  ) {
    const value = this.data.services?.[name];
    return value ? { ...value } : null;
  }
  async connectHistory(
    password: string,
    replace = false,
  ): Promise<{ status: string }> {
    if (
      !this.data.account ||
      !this.data.services ||
      this.connecting ||
      this.binding
    )
      return { status: "unavailable" };
    if (this.data.services.conversations && !replace)
      return { status: "connected" };
    this.connecting = true;
    const portal = new PortalSession(this.server, this.transport);
    try {
      const rejected = await portal.authenticate({
        intent: "login",
        email: this.data.account.email,
        password,
      });
      if (rejected) return rejected;
      const owner = await portal.identity();
      if (owner.id !== this.data.account.id) return { status: "wrong_account" };
      const key = await portal.conversationsKey(this.data.installationId);
      const next = {
        ...this.data,
        services: {
          ...this.data.services,
          conversations: {
            url: this.server + "/conversations",
            token: key.token,
          },
        },
      };
      this.validateServices(next.services);
      await this.persist(next);
      this.data = next;
      return { status: "connected" };
    } catch {
      return { status: "unavailable" };
    } finally {
      await portal.close();
      this.connecting = false;
    }
  }
  private async call(
    endpoint: string,
    body: Record<string, string>,
    bearer?: string,
  ) {
    const response = await this.transport(this.server + endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": bearer
          ? "application/json"
          : "application/x-www-form-urlencoded",
        ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
      },
      body: bearer
        ? JSON.stringify(body)
        : new URLSearchParams(body).toString(),
    });
    const text = await response.text();
    if (text.length > 32768) throw Error("Account response too large");
    return {
      ok: response.ok,
      value: JSON.parse(text) as Record<string, unknown>,
    };
  }
  async connect(input: AccountCredentials): Promise<DirectLoginResult> {
    if (this.connecting || this.binding) return { status: "unavailable" };
    if (input.intent === "register" && this.data.account)
      return { status: "wrong_account" };
    this.connecting = true;
    const portal = new PortalSession(this.server, this.transport);
    const browser = randomBytes(32).toString("hex");
    try {
      const rejected = await portal.authenticate(input);
      if (rejected) return rejected;
      const account = await portal.identity();
      if (this.data.account && this.data.account.id !== account.id)
        return { status: "wrong_account" };
      const flow = await this.start("login", browser);
      await portal.approve(flow.userCode);
      // The grant has never been polled; the portal permits its first poll immediately.
      const pending = this.flows.get(flow.flowId)!;
      pending.next = this.clock();
      pending.expectedAccount = account.id;
      const result = await this.poll(flow.flowId, browser);
      if (result.status !== "connected") return { status: "unavailable" };
      if (result.account.id !== account.id) return { status: "unavailable" };
      const services = { ...this.data.services! };
      let repaired = false;
      for (const name of requiredMcpServices) {
        if (services[name]) continue;
        const key = await portal.serviceKey(name, this.data.installationId);
        services[name] = { url: this.server + "/" + name, token: key.token };
        repaired = true;
      }
      // Optional first-party grants are issued only during an authenticated login.
      for (const name of ["library", "wallets"] as const) {
        if (services[name] || (this.data.disconnected ?? []).includes(name))
          continue;
        try {
          const key = await portal.serviceKey(name, this.data.installationId);
          services[name] = { url: this.server + "/" + name, token: key.token };
          repaired = true;
        } catch {
          /* An unavailable optional service must not prevent login. */
        }
      }
      if (repaired) {
        const next = {
          ...this.data,
          version: services.library ? (2 as const) : this.data.version,
          services,
          disconnected: (this.data.disconnected ?? []).filter(
            (name) => !isRequiredMcpService(name),
          ),
        };
        this.validateServices(next.services);
        await this.persist(next);
        this.data = next;
      }
      return result;
    } catch {
      return { status: "unavailable" };
    } finally {
      this.cancel(browser);
      await portal.close();
      this.connecting = false;
    }
  }
  cancel(browser: string) {
    for (const [id, flow] of this.flows)
      if (flow.browser === browser) {
        flow.cancelled = true;
        this.flows.delete(id);
      }
  }
  async start(
    intent: "login" | "register",
    browser: string,
  ): Promise<LoginFlow> {
    if (intent === "register" && this.data.account)
      throw Error("Installation already bound");
    for (const [id, f] of this.flows)
      if (f.expires <= this.clock()) this.flows.delete(id);
    if (this.flows.size >= 64) throw Error("Too many pending logins");
    for (const [id, f] of this.flows)
      if (f.browser === browser && !f.busy) this.flows.delete(id);
    const response = await this.call("/oauth/device_authorization", {
      client_id: "nora",
      installation_id: this.data.installationId,
      scope: "memory projects vault",
    });
    if (!response.ok) throw Error("Account authority unavailable");
    const v = z
      .object({
        device_code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
        user_code: z.string().regex(/^[A-Z0-9]{6,16}$/),
        verification_uri_complete: z.string().url(),
        expires_in: z.number().int().min(30).max(600),
        interval: z.number().int().min(1).max(30),
      })
      .parse(response.value);
    const url = new URL(v.verification_uri_complete);
    if (
      url.origin !== this.server ||
      url.pathname !== "/connect" ||
      url.username ||
      url.password ||
      url.searchParams.get("user_code") !== v.user_code
    )
      throw Error("Invalid verification URL");
    if (intent === "register") url.searchParams.set("screen_hint", "signup");
    const id = randomBytes(32).toString("hex"),
      interval = Math.max(5, v.interval);
    this.flows.set(id, {
      browser,
      code: v.device_code,
      expires: this.clock() + v.expires_in * 1000,
      next: this.clock() + interval * 1000,
      interval,
      busy: false,
    });
    return {
      flowId: id,
      userCode: v.user_code,
      url: url.href,
      interval,
      expiresIn: v.expires_in,
    };
  }
  private validateServices(services: NonNullable<Saved["services"]>) {
    for (const [name, s] of Object.entries(services)) {
      if (!s) continue;
      const u = new URL(s.url);
      if (
        u.origin !== this.server ||
        u.pathname !== "/" + name ||
        u.search ||
        u.hash ||
        u.username ||
        u.password
      )
        throw Error("Invalid MCP service URL");
    }
  }
  async poll(id: string, browser: string): Promise<LoginResult> {
    const f = this.flows.get(id);
    if (
      !f ||
      f.browser.length !== browser.length ||
      !timingSafeEqual(Buffer.from(f.browser), Buffer.from(browser))
    )
      return { status: "expired" };
    if (f.expires <= this.clock()) {
      this.flows.delete(id);
      return { status: "expired" };
    }
    if (f.result) return f.result;
    if (f.busy || this.binding || f.next > this.clock())
      return { status: "pending", interval: f.interval };
    f.busy = true;
    f.next = this.clock() + f.interval * 1000;
    try {
      const response = await this.call("/oauth/token", {
        client_id: "nora",
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        device_code: f.code,
      });
      if (f.cancelled) return { status: "expired" };
      if (!response.ok) {
        const error = response.value.error;
        if (error === "authorization_pending" || error === "slow_down") {
          if (error === "slow_down") {
            f.interval = Math.min(60, f.interval + 5);
            f.next = this.clock() + f.interval * 1000;
          }
          return { status: "pending", interval: f.interval };
        }
        return (f.result = {
          status: error === "access_denied" ? "denied" : "expired",
        });
      }
      const grant = z
        .object({
          access_token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
          account: identity,
        })
        .parse(response.value);
      if (f.expectedAccount && grant.account.id !== f.expectedAccount)
        return (f.result = { status: "wrong_account" });
      if (this.data.account) {
        if (this.data.account.id !== grant.account.id)
          return (f.result = { status: "wrong_account" });
        return (f.result = {
          status: "connected",
          account: { ...this.data.account },
        });
      }
      if (this.binding) return (f.result = { status: "unavailable" });
      this.binding = true;
      try {
        const b = await this.call(
          "/api/heart/bootstrap",
          {},
          grant.access_token,
        );
        if (f.cancelled) return { status: "expired" };
        if (!b.ok) return (f.result = { status: "unavailable" });
        const bundle = z
          .object({
            account: identity,
            services: saved.shape.services.unwrap(),
          })
          .parse(b.value);
        if (
          bundle.account.id !== grant.account.id ||
          bundle.account.email !== grant.account.email
        )
          throw Error("Account identity mismatch");
        this.validateServices(bundle.services);
        const next = {
          ...this.data,
          account: grant.account,
          services: bundle.services,
        };
        await this.persist(next);
        this.data = next;
        if (f.cancelled) return { status: "expired" };
        return (f.result = {
          status: "connected",
          account: { ...grant.account },
        });
      } finally {
        this.binding = false;
      }
    } catch {
      // Never replay a token exchange/bootstrap of unknown outcome.
      return (f.result = { status: "unavailable" });
    } finally {
      f.busy = false;
    }
  }
}
