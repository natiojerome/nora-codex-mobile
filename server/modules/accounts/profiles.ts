import { mkdir, readdir, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DeviceAccount } from "./device-account.js";
import { PortalSession } from "./portal-session.js";
import type {
  AccountProfiles,
  McpService,
} from "../../contracts/account-profiles.js";
import type { AccountCredentials } from "../../contracts/account.js";
export class LocalAccountProfiles implements AccountProfiles {
  private primary!: DeviceAccount;
  private active!: DeviceAccount;
  private selected: string | undefined;
  private changing = false;
  constructor(
    private readonly folder: string,
    private readonly transport: typeof fetch = fetch,
    private readonly server = "https://mcps.natio.re",
  ) {}
  private device(folder: string) {
    return new DeviceAccount(folder, this.server, this.transport);
  }
  async init() {
    this.primary = this.device(this.folder);
    await this.primary.init();
    this.active = this.primary;
    const target = await DeviceAccount.activeFolder(this.folder);
    if (target !== this.folder) {
      this.active = this.device(target);
      await this.active.init();
      this.selected = this.active.state().account?.id;
      if (!this.selected) throw Error("Invalid active profile");
    }
  }
  legacyAccount() {
    return this.primary.state().account?.id;
  }
  state() {
    return this.active.state();
  }
  connect(input: AccountCredentials) {
    return this.active.connect(input);
  }
  start(intent: "login" | "register", browser: string) {
    return this.active.start(intent, browser);
  }
  poll(id: string, browser: string) {
    return this.active.poll(id, browser);
  }
  cancel(browser: string) {
    this.active.cancel(browser);
  }
  credential(name: McpService) {
    return this.active.credential(name);
  }
  connectHistory(password: string, replace?: boolean) {
    return this.active.connectHistory(password, replace);
  }
  disconnectService(name: McpService) {
    return this.active.disconnectService(name);
  }
  reconnectService(name: McpService, password: string) {
    return this.active.reconnectService(name, password);
  }
  policyFolder() {
    return this.selected
      ? path.join(this.folder, "profiles", this.selected)
      : path.dirname(this.folder);
  }
  async personalWorkspace() {
    const id = this.state().account?.id;
    return !id || id === this.legacyAccount() ? "demo" : "profile-" + id;
  }
  async list() {
    const items = [this.primary.state().account].filter((v) => v !== undefined);
    try {
      for (const entry of await readdir(path.join(this.folder, "profiles"), {
        withFileTypes: true,
      })) {
        if (!entry.isDirectory() || !z.uuid().safeParse(entry.name).success)
          continue;
        const device = this.device(
          path.join(this.folder, "profiles", entry.name),
        );
        await device.init();
        const account = device.state().account;
        if (account && account.id === entry.name) items.push(account);
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    return { active: this.state().account?.id ?? "", items };
  }
  async change(
    email: string,
    password: string,
    commit: (activate: () => Promise<void>) => Promise<void>,
  ) {
    if (this.changing) return { status: "unavailable" };
    this.changing = true;
    const portal = new PortalSession(this.server, this.transport);
    try {
      const rejected = await portal.authenticate({
        intent: "login",
        email,
        password,
      });
      if (rejected) return rejected;
      const identity = await portal.identity();
      let target: DeviceAccount;
      if (identity.id === this.legacyAccount()) target = this.primary;
      else {
        const directory = path.join(this.folder, "profiles", identity.id);
        await mkdir(directory, { recursive: true, mode: 0o700 });
        target = this.device(directory);
        await target.init();
        const result = await target.connect({
          intent: "login",
          email,
          password,
        });
        if (result.status !== "connected") return result;
      }
      await commit(async () => {
        const pointer = path.join(this.folder, "active-profile.json"),
          temp = pointer + "." + randomUUID();
        // The primary account is addressed explicitly; a UUID pointer never traverses paths.
        await writeFile(temp, JSON.stringify({ id: identity.id }), {
          mode: 0o600,
          flag: "wx",
        });
        if (identity.id === this.legacyAccount()) {
          // Use a primary marker rather than a duplicate profile or moving account files.
          await writeFile(temp, JSON.stringify({ primary: true }), {
            mode: 0o600,
          });
        }
        await rename(temp, pointer);
        this.active = target;
        this.selected =
          identity.id === this.legacyAccount() ? undefined : identity.id;
      });
      return { status: "connected" };
    } catch {
      return { status: "unavailable" };
    } finally {
      await portal.close();
      this.changing = false;
    }
  }
}
