import { randomBytes, createHash } from "node:crypto";
import {
  mkdir,
  readFile,
  writeFile,
  rename,
  unlink,
  stat,
} from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
const record = z.strictObject({
  expiresAt: z.number().finite(),
  accountId: z.string().uuid().optional(),
  knownProfiles: z.array(z.uuid()).optional(),
});
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export class BrowserAuth {
  constructor(
    private readonly folder: string,
    private readonly lifetimeMs = 7 * 86400000,
  ) {}
  private file(kind: "tickets" | "sessions", token: string) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw Error("Invalid credential");
    return path.join(this.folder, kind, digest(token));
  }
  async init() {
    for (const name of ["", "tickets", "sessions"]) {
      const dir = path.join(this.folder, name);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      const s = await stat(dir);
      if ((s.mode & 0o077) !== 0 || s.uid !== process.getuid?.())
        throw Error("Private browser state required");
    }
  }
  async claim(ticket: string): Promise<string> {
    const file = this.file("tickets", ticket);
    const entry = record.parse(JSON.parse(await readFile(file, "utf8")));
    if (entry.expiresAt <= Date.now()) throw Error("Expired ticket");
    await rename(file, file + ".used"); // Only one process/request can consume this file.
    return this.issue();
  }
  async issue(
    accountId?: string,
    knownProfiles: readonly string[] = [],
  ): Promise<string> {
    const session = randomBytes(32).toString("hex");
    await writeFile(
      this.file("sessions", session),
      JSON.stringify({
        expiresAt: Date.now() + this.lifetimeMs,
        ...(accountId
          ? {
              accountId,
              knownProfiles: [...new Set([...knownProfiles, accountId])],
            }
          : {}),
      }),
      { mode: 0o600, flag: "wx" },
    );
    return session;
  }
  token(cookie: string | undefined): string | undefined {
    return /(?:^|;\s*)__Host-nora-session=([a-f0-9]{64})(?:;|$)/.exec(
      cookie ?? "",
    )?.[1];
  }
  async valid(session: string | undefined): Promise<boolean> {
    if (!session) return false;
    try {
      return (
        record.parse(
          JSON.parse(await readFile(this.file("sessions", session), "utf8")),
        ).expiresAt > Date.now()
      );
    } catch {
      return false;
    }
  }
  async account(session: string | undefined): Promise<string | undefined> {
    if (!session || !(await this.valid(session))) return undefined;
    return record.parse(
      JSON.parse(await readFile(this.file("sessions", session), "utf8")),
    ).accountId;
  }
  async profiles(session: string | undefined): Promise<string[]> {
    if (!session || !(await this.valid(session))) return [];
    const value = record.parse(
      JSON.parse(await readFile(this.file("sessions", session), "utf8")),
    );
    return value.knownProfiles ?? (value.accountId ? [value.accountId] : []);
  }
  async binding(session: string | undefined) {
    if (!session || !(await this.valid(session))) return null;
    const r = record.parse(
      JSON.parse(await readFile(this.file("sessions", session), "utf8")),
    );
    return r.accountId
      ? {
          hash: digest(session),
          owner: r.accountId,
          expiresAt: new Date(r.expiresAt).toISOString(),
        }
      : null;
  }
  async validBinding(hash: string, owner: string) {
    if (!/^[a-f0-9]{64}$/.test(hash)) return false;
    try {
      const r = record.parse(
        JSON.parse(
          await readFile(path.join(this.folder, "sessions", hash), "utf8"),
        ),
      );
      return r.expiresAt > Date.now() && r.accountId === owner;
    } catch {
      return false;
    }
  }
  async logout(session: string | undefined) {
    if (session) await unlink(this.file("sessions", session)).catch(() => {});
  }
  cookie(session: string) {
    return `__Host-nora-session=${session}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(this.lifetimeMs / 1000)}`;
  }
}
