import { AsyncLocalStorage } from "node:async_hooks";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { DeviceAccount } from "./device-account.js";
import { PortalSession } from "./portal-session.js";
import type {
  AccountProfiles,
  McpService,
} from "../../contracts/account-profiles.js";
import type { AccountCredentials } from "../../contracts/account.js";
export class LocalAccountProfiles implements AccountProfiles {
  private primary!: DeviceAccount;
  private readonly context = new AsyncLocalStorage<DeviceAccount | undefined>();
  private readonly devices = new Map<string, DeviceAccount>();
  private readonly creating = new Map<string, Promise<DeviceAccount>>();
  private readonly loading = new Map<string, Promise<DeviceAccount | null>>();
  constructor(
    private readonly folder: string,
    private readonly transport: typeof fetch = fetch,
    private readonly server = "https://mcps.natio.re",
  ) {}
  private device(folder: string) {
    return new DeviceAccount(folder, this.server, this.transport);
  }
  private current() {
    return this.context.getStore() ?? this.primary;
  }
  async init() {
    this.primary = this.device(this.folder);
    await this.primary.init();
    const id = this.primary.state().account?.id;
    if (id) this.devices.set(id, this.primary);
  }
  private load(id: string): Promise<DeviceAccount | null> {
    if (this.primary.state().account?.id === id)
      return Promise.resolve(this.primary);
    const cached = this.devices.get(id);
    if (cached) return Promise.resolve(cached);
    let pending = this.loading.get(id);
    if (!pending) {
      pending = (async () => {
        const folder = await DeviceAccount.profileFolder(this.folder, id);
        if (!folder) return null;
        const device = this.device(folder);
        await device.init();
        this.devices.set(id, device);
        return device;
      })().finally(() => this.loading.delete(id));
      this.loading.set(id, pending);
    }
    return pending;
  }
  async run(id: string | undefined, next: () => void) {
    const device = id ? await this.load(id) : undefined;
    if (id && !device) throw Error("Unknown profile");
    this.context.run(device ?? undefined, next);
  }
  legacyAccount() {
    return this.primary.state().account?.id;
  }
  verifyPassword(password: string) {
    return this.current().verifyPassword(password);
  }
  privateVaultConnection(password: string) {
    return this.current().privateVaultConnection(password);
  }
  state() {
    return this.current().state();
  }
  async connect(input: AccountCredentials) {
    if (!this.primary.state().configured) return this.primary.connect(input);
    const portal = new PortalSession(this.server, this.transport);
    try {
      const rejected = await portal.authenticate(input);
      if (rejected) return rejected;
      const identity = await portal.identity(),
        device = await this.load(identity.id);
      return device
        ? device.connect(input)
        : { status: "wrong_account" as const };
    } catch {
      return { status: "unavailable" as const };
    } finally {
      await portal.close();
    }
  }
  start(intent: "login" | "register", browser: string) {
    return this.current().start(intent, browser);
  }
  poll(id: string, browser: string) {
    return this.current().poll(id, browser);
  }
  cancel(browser: string) {
    this.current().cancel(browser);
  }
  credential(name: McpService) {
    return this.current().credential(name);
  }
  connectHistory(password: string, replace?: boolean) {
    return this.current().connectHistory(password, replace);
  }
  disconnectService(name: McpService) {
    return this.current().disconnectService(name);
  }
  reconnectService(name: McpService, password: string) {
    return this.current().reconnectService(name, password);
  }
  policyFolder() {
    const id = this.state().account?.id;
    return !id || id === this.legacyAccount()
      ? path.dirname(this.folder)
      : path.join(this.folder, "profiles", id);
  }
  async personalWorkspace() {
    const id = this.state().account?.id;
    return !id || id === this.legacyAccount() ? "demo" : "profile-" + id;
  }
  async list() {
    return {
      active: this.state().account?.id ?? "",
      items: await DeviceAccount.accounts(this.folder),
    };
  }
  async change(
    email: string,
    password: string,
    commit: (activate: () => Promise<void>) => Promise<void>,
  ) {
    const portal = new PortalSession(this.server, this.transport);
    try {
      const rejected = await portal.authenticate({
        intent: "login",
        email,
        password,
      });
      if (rejected) return rejected;
      const identity = await portal.identity();
      let device = await this.load(identity.id);
      if (!device) {
        let pending = this.creating.get(identity.id);
        if (!pending) {
          pending = (async () => {
            const folder = path.join(this.folder, "profiles", identity.id);
            await mkdir(folder, { recursive: true, mode: 0o700 });
            const target = this.device(folder);
            await target.init();
            const result = await target.connect({
              intent: "login",
              email,
              password,
            });
            if (result.status !== "connected")
              throw Error("Profile connection not confirmed");
            this.devices.set(identity.id, target);
            return target;
          })().finally(() => this.creating.delete(identity.id));
          this.creating.set(identity.id, pending);
        }
        device = await pending;
      }
      await commit(async () => {});
      return { status: "connected", account: identity };
    } catch {
      return { status: "unavailable" };
    } finally {
      await portal.close();
    }
  }
}
