import { z } from "zod";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  open,
  rename,
  readdir,
  lstat,
} from "node:fs/promises";
import path from "node:path";
export const adminHash = (value: unknown): string =>
  createHash("sha256")
    .update(
      JSON.stringify(value, (_key, v) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? Object.fromEntries(
              Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
            )
          : v,
      ),
    )
    .digest("hex");
export class AdminFailure extends Error {
  constructor(
    readonly code:
      | "INVALID"
      | "DENIED"
      | "CONFLICT"
      | "NOT_FOUND"
      | "UNAVAILABLE"
      | "OUTCOME_UNKNOWN",
    message: string = code,
  ) {
    super(message);
  }
}
export const adminResource = z.enum(["caddy", "ufw", "automations"]);
export type AdminResource = z.infer<typeof adminResource>;
const revision = z.string().regex(/^[a-f0-9]{64}$/);
export const adminSchemas = {
  admin_read: z.strictObject({}),
  admin_plan: z.strictObject({
    expectedRevision: revision,
    change: z.record(z.string(), z.unknown()),
  }),
  admin_apply: z.strictObject({
    operationId: z.uuid(),
    expectedRevision: revision,
    change: z.record(z.string(), z.unknown()),
  }),
  admin_operation_get: z.strictObject({ operationId: z.uuid() }),
  admin_rollback: z.strictObject({
    operationId: z.uuid(),
    targetOperationId: z.uuid(),
    expectedRevision: revision,
  }),
};
export type AdminMethod = keyof typeof adminSchemas;
export interface AdminDriver {
  read(): Promise<unknown>;
  view(state: unknown): Record<string, unknown>;
  target(state: unknown, change: unknown): Promise<unknown>;
  write(before: unknown, target: unknown): Promise<void>;
  rollback?(before: unknown, after: unknown): Promise<unknown>;
}
export interface AdminReceipt {
  format: 1;
  operationId: string;
  resource: AdminResource;
  principal: string;
  requestHash: string;
  status: "pending" | "succeeded" | "not_applied" | "outcome_unknown";
  before: unknown;
  after: unknown;
  beforeRevision: string;
  afterRevision: string;
  createdAt: string;
  completedAt?: string;
  rollbackOf?: string;
}
export async function atomicAdminFile(
  file: string,
  text: string,
  mode = 0o600,
) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + randomUUID() + ".tmp",
    f = await open(temp, "wx", mode);
  try {
    await f.writeFile(text);
    await f.sync();
  } finally {
    await f.close();
  }
  await rename(temp, file);
  const dir = await open(path.dirname(file), "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}
const locks = new Map<string, Promise<unknown>>();
export class AdminTransactions {
  constructor(private readonly folder: string) {}
  private async locked<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const old = locks.get(key) ?? Promise.resolve(),
      work = old.catch(() => {}).then(fn);
    locks.set(key, work);
    try {
      return await work;
    } finally {
      if (locks.get(key) === work) locks.delete(key);
    }
  }
  async execute(
    principal: string,
    resource: AdminResource,
    driver: AdminDriver,
    method: AdminMethod,
    raw: unknown,
  ): Promise<Record<string, unknown>> {
    const args = adminSchemas[method].parse(raw) as Record<string, unknown>;
    z.uuid().parse(principal);
    const folder = path.join(this.folder, resource, principal);
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const st = await lstat(folder);
    if (
      !st.isDirectory() ||
      st.isSymbolicLink() ||
      (st.mode & 0o077) !== 0 ||
      st.uid !== process.getuid?.()
    )
      throw new AdminFailure("DENIED");
    // The trusted service is a singleton bound to its protected Unix socket.
    return this.locked(
      path.resolve(this.folder) +
        ":" +
        resource +
        (resource === "automations" ? ":" + principal : ""),
      async () => {
        const file = (id: string) =>
          path.join(folder, z.uuid().parse(id) + ".json");
        const load = async (id: string): Promise<AdminReceipt> => {
          try {
            const value = JSON.parse(
              await readFile(file(id), "utf8"),
            ) as AdminReceipt;
            if (
              value.format !== 1 ||
              value.operationId !== id ||
              value.principal !== principal ||
              value.resource !== resource ||
              ![
                "pending",
                "succeeded",
                "not_applied",
                "outcome_unknown",
              ].includes(value.status) ||
              !/^[a-f0-9]{64}$/.test(value.requestHash) ||
              adminHash(value.before) !== value.beforeRevision ||
              adminHash(value.after) !== value.afterRevision
            )
              throw new AdminFailure(
                "UNAVAILABLE",
                "Invalid durable operation receipt",
              );
            return value;
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code === "ENOENT")
              throw new AdminFailure("NOT_FOUND");
            throw e;
          }
        };
        // The socket has one writer. Invalidate the index before changing a receipt.
        // On restart or after a crash rebuild from the checksummed source records.
        const index = path.join(folder, ".unfinished-v1");
        let unfinished: Set<string> | undefined;
        const rebuild = async () => {
          const ids = new Set<string>();
          for (const name of await readdir(folder)) {
            if (!name.endsWith(".json")) continue;
            const r = await load(name.slice(0, -5));
            if (["pending", "outcome_unknown"].includes(r.status))
              ids.add(r.operationId);
          }
          return ids;
        };
        const readIndex = async () => {
          try {
            const value = JSON.parse(await readFile(index, "utf8"));
            const ids = z.array(z.uuid()).parse(value.ids);
            if (value.digest === adminHash(ids)) return new Set(ids);
          } catch {
            /* absent or inconsistent index */
          }
          return rebuild();
        };
        const persist = async (ids: Set<string>) => {
          const list = [...ids];
          await atomicAdminFile(
            index,
            JSON.stringify({ ids: list, digest: adminHash(list) }),
          );
        };
        const save = async (r: AdminReceipt) => {
          unfinished ??= await readIndex();
          await atomicAdminFile(index, "{}");
          await atomicAdminFile(file(r.operationId), JSON.stringify(r));
          if (["pending", "outcome_unknown"].includes(r.status))
            unfinished.add(r.operationId);
          else unfinished.delete(r.operationId);
          await persist(unfinished);
        };
        const result = (r: AdminReceipt) => ({
          format: 1,
          operationId: r.operationId,
          resource: r.resource,
          status: r.status,
          beforeRevision: r.beforeRevision,
          afterRevision: r.afterRevision,
          ...(r.rollbackOf ? { rollbackOf: r.rollbackOf } : {}),
        });
        const reconcile = async (r: AdminReceipt) => {
          if (r.status !== "pending" && r.status !== "outcome_unknown")
            return r;
          let revision: string;
          try {
            revision = adminHash(await driver.read());
          } catch {
            r.status = "outcome_unknown";
            await save(r);
            return r;
          }
          r.status =
            revision === r.afterRevision
              ? "succeeded"
              : revision === r.beforeRevision
                ? "not_applied"
                : "outcome_unknown";
          if (r.status !== "outcome_unknown")
            r.completedAt = new Date().toISOString();
          await save(r);
          return r;
        };
        if (method === "admin_operation_get")
          return result(await reconcile(await load(String(args.operationId))));
        const operationId = String(args.operationId),
          requestHash = adminHash({ method, args });
        if (method === "admin_apply" || method === "admin_rollback")
          try {
            const old = await load(operationId);
            if (old.requestHash !== requestHash)
              throw new AdminFailure(
                "CONFLICT",
                "Operation ID already used for a different request",
              );
            return result(await reconcile(old));
          } catch (e) {
            if (!(e instanceof AdminFailure && e.code === "NOT_FOUND")) throw e;
          }
        const state = await driver.read(),
          current = adminHash(state);
        if (method === "admin_read")
          return {
            format: 1,
            resource,
            revision: current,
            ...driver.view(state),
            capabilities: {
              read: true,
              plan: true,
              apply: true,
              rollback: true,
            },
          };
        if (method === "admin_plan") {
          if (args.expectedRevision !== current)
            throw new AdminFailure("CONFLICT");
          const after = await driver.target(state, args.change);
          return {
            format: 1,
            resource,
            expectedRevision: current,
            targetRevision: adminHash(after),
            preview: driver.view(after),
            executable: true,
          };
        }
        unfinished = await readIndex();
        for (const id of unfinished) {
          const r = await load(id);
          if (
            ["pending", "outcome_unknown"].includes(r.status) &&
            (await reconcile(r)).status === "outcome_unknown"
          )
            throw new AdminFailure(
              "OUTCOME_UNKNOWN",
              "Reconcile the unfinished operation before another write",
            );
        }
        if (args.expectedRevision !== current)
          throw new AdminFailure("CONFLICT");
        let after: unknown;
        if (method === "admin_rollback") {
          const target = await reconcile(
            await load(String(args.targetOperationId)),
          );
          if (target.status !== "succeeded" || current !== target.afterRevision)
            throw new AdminFailure(
              "CONFLICT",
              "State changed since the operation",
            );
          after = driver.rollback
            ? await driver.rollback(target.before, target.after)
            : target.before;
        } else after = await driver.target(state, args.change);
        const receipt: AdminReceipt = {
          format: 1,
          operationId,
          resource,
          principal,
          requestHash,
          status: "pending",
          before: state,
          after,
          beforeRevision: current,
          afterRevision: adminHash(after),
          createdAt: new Date().toISOString(),
          ...(method === "admin_rollback"
            ? { rollbackOf: String(args.targetOperationId) }
            : {}),
        };
        await save(receipt); // durable before the first external effect
        try {
          await driver.write(state, after);
        } catch {
          /* The observed state, not the command response, decides the outcome. */
        }
        try {
          return result(await reconcile(receipt));
        } catch {
          throw new AdminFailure(
            "OUTCOME_UNKNOWN",
            "The effect was attempted; reconcile the durable pending receipt",
          );
        }
      },
    );
  }
}
