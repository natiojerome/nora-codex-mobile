import {
  PrivateFailure,
  type PrivateVault,
  type PrivateMetadataStore,
  type PrivateRequestInput,
  type PrivateContext,
  type PrivateEntry,
  type PrivateForm,
} from "../contracts/private-values.js";
import type { McpConnections } from "../contracts/mcp-connections.js";
const canonical = (value: unknown) =>
  JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
/** Value lifetime and usage policy. No provider SDK, filesystem or durable value storage. */
export class PrivateValues {
  private temporary = new Map<
    string,
    {
      values: Record<string, string>;
      entry: PrivateEntry;
      expires: number;
      bytes: number;
    }
  >();
  private temporaryBytes = 0;
  private grants = new Map<string, number>();
  private locks = new Map<string, Promise<unknown>>();
  constructor(
    private readonly metadata: PrivateMetadataStore,
    private readonly vault: PrivateVault,
    private readonly connections: () => McpConnections,
    private readonly lifetimeMs = 10 * 60000,
    private readonly now = Date.now,
    private readonly temporaryBudgetBytes = 16 * 1024 * 1024,
  ) {
    setInterval(() => this.sweep(), 15000).unref();
  }
  private serial<T>(id: string, work: () => Promise<T>) {
    const previous = this.locks.get(id) ?? Promise.resolve(),
      p = previous.catch(() => {}).then(work);
    this.locks.set(id, p);
    void p
      .finally(() => {
        if (this.locks.get(id) === p) this.locks.delete(id);
      })
      .catch(() => {});
    return p;
  }
  private sweep() {
    for (const [id, v] of this.temporary)
      if (v.expires <= this.now()) this.dropTemporary(id);
    for (const [id, e] of this.grants)
      if (e <= this.now()) this.grants.delete(id);
  }
  private dropTemporary(id: string) {
    const old = this.temporary.get(id);
    if (old) {
      this.temporaryBytes -= old.bytes;
      this.temporary.delete(id);
    }
  }
  private putTemporary(
    id: string,
    values: Record<string, string>,
    entry: PrivateEntry,
    expires: number,
  ) {
    const bytes = Buffer.byteLength(JSON.stringify(values)),
      total =
        this.temporaryBytes - (this.temporary.get(id)?.bytes ?? 0) + bytes;
    if (total > this.temporaryBudgetBytes)
      throw new PrivateFailure("UNAVAILABLE");
    this.temporary.set(id, {
      values: structuredClone(values),
      entry,
      expires,
      bytes,
    });
    this.temporaryBytes = total;
  }
  authorize(binding: string) {
    this.sweep();
    this.grants.set(binding, this.now() + 5 * 60000);
  }
  private authorized(binding: string) {
    this.sweep();
    if ((this.grants.get(binding) ?? 0) <= this.now())
      throw new PrivateFailure("REAUTH_REQUIRED");
  }
  async connect(c: { url: string; token: string }) {
    await this.vault.connect(c);
  }
  async list() {
    this.sweep();
    const data = await this.metadata.read(),
      configured = await this.vault.configured();
    return {
      configured,
      forms: data.forms.map((f) => this.fresh(f)),
      entries: [
        ...(configured ? await this.vault.list() : []),
        ...[...this.temporary.values()].map((v) => v.entry),
      ],
    };
  }
  private fresh(f: PrivateForm): PrivateForm {
    return {
      ...f,
      status:
        f.status === "pending" && Date.parse(f.expiresAt) <= this.now()
          ? "expired"
          : f.submission?.retain === false &&
              !this.temporary.has(f.id) &&
              f.status === "received"
            ? "expired"
            : f.status,
    };
  }
  async request(input: PrivateRequestInput) {
    if (
      !input.fields.length ||
      new Set(input.fields.map((f) => f.id)).size !== input.fields.length
    )
      throw new PrivateFailure("INVALID");
    let fields = input.fields,
      purpose: "note" | "mcp-bearer" = "note",
      targetVersion: number | null = null;
    if (input.targetId) {
      const c = await this.connections().read(input.targetId);
      if (c.managedService || c.auth === "oauth")
        throw new PrivateFailure("DENIED");
      purpose = "mcp-bearer";
      targetVersion = c.version;
      fields = [
        { id: "token", label: "Clé d’accès", type: "secret", required: true },
      ];
    }
    const normalized = { ...input, fields, targetId: input.targetId ?? null };
    return this.metadata.update((d) => {
      const old = d.forms.find((f) => f.id === input.id);
      if (old) {
        if (
          canonical([
            old.title,
            old.fields,
            old.sessionId,
            old.projectId,
            old.targetId,
          ]) !==
          canonical([
            input.title,
            fields,
            input.sessionId,
            input.projectId,
            input.targetId ?? null,
          ])
        )
          throw new PrivateFailure("CONFLICT");
        return this.fresh(old);
      }
      const f: PrivateForm = {
        ...normalized,
        purpose,
        targetVersion,
        createdAt: new Date(this.now()).toISOString(),
        expiresAt: new Date(this.now() + this.lifetimeMs).toISOString(),
        status: "pending",
      };
      d.forms.push(f);
      return f;
    });
  }
  async form(id: string) {
    this.sweep();
    const f = (await this.metadata.read()).forms.find((f) => f.id === id);
    if (!f) throw new PrivateFailure("NOT_FOUND");
    return this.fresh(f);
  }
  async submit(
    id: string,
    values: Record<string, string>,
    retain: boolean,
    scope: PrivateContext["scope"],
  ) {
    return this.serial(id, async () => {
      const f = await this.form(id);
      if (f.status === "expired" || f.status === "cancelled")
        throw new PrivateFailure("EXPIRED");
      if (f.status === "received") {
        if (f.scope !== scope || f.submission?.retain !== retain)
          throw new PrivateFailure("CONFLICT");
        const old = await this.values(f.entryId!);
        if (canonical(old) !== canonical(values))
          throw new PrivateFailure("CONFLICT");
        return { accepted: true, id: f.id };
      }
      if (
        f.submission &&
        (f.submission.retain !== retain || f.submission.scope !== scope)
      )
        throw new PrivateFailure("CONFLICT");
      if (
        Object.keys(values).some((k) => !f.fields.some((v) => v.id === k)) ||
        f.fields.some(
          (v) =>
            v.required && (!values[v.id] || typeof values[v.id] !== "string"),
        )
      )
        throw new PrivateFailure("INVALID");
      if (
        (scope === "project" && !f.projectId) ||
        (scope === "conversation" && !f.sessionId)
      )
        throw new PrivateFailure("INVALID");
      if (f.purpose === "mcp-bearer" && (!retain || scope === "conversation"))
        throw new PrivateFailure("INVALID");
      await this.metadata.update((d) => {
        const current = d.forms.find((v) => v.id === id)!;
        if (
          current.submission &&
          (current.submission.retain !== retain ||
            current.submission.scope !== scope)
        )
          throw new PrivateFailure("CONFLICT");
        current.submission = { retain, scope };
      });
      const context: PrivateContext = {
        scope,
        projectId: f.projectId,
        sessionId: f.sessionId,
        purpose: f.purpose,
        targetId: f.targetId,
        fields: f.fields,
      };
      let entryId: string;
      if (retain) {
        const entry = await this.vault.create(f.id, f.title, context, values);
        entryId = entry.id;
        if (f.purpose === "mcp-bearer") {
          const c = await this.connections().read(f.targetId!);
          if (!this.connections().bindSecret)
            throw new PrivateFailure("UNAVAILABLE");
          await this.connections().bindSecret!(
            c.id,
            f.targetVersion!,
            entry.id,
            scope === "project" ? f.projectId : null,
          );
        }
      } else {
        entryId = f.id;
        const expires = Date.parse(f.expiresAt);
        this.putTemporary(
          f.id,
          values,
          {
            id: f.id,
            label: f.title,
            version: 1,
            context,
            temporary: true,
            expiresAt: f.expiresAt,
          },
          expires,
        );
      }
      await this.metadata.update((d) => {
        const current = d.forms.find((v) => v.id === id)!;
        current.status = "received";
        current.entryId = entryId;
        current.scope = scope;
      });
      return { accepted: true, id: f.id };
    });
  }
  private async entry(id: string) {
    this.sweep();
    const t = this.temporary.get(id);
    if (t) return t.entry;
    const item = (await this.vault.list()).find((e) => e.id === id);
    if (!item) throw new PrivateFailure("NOT_FOUND");
    return item;
  }
  private async values(id: string) {
    this.sweep();
    const t = this.temporary.get(id);
    if (t) return structuredClone(t.values);
    return this.vault.read((await this.entry(id)).id);
  }
  async reveal(id: string, binding: string) {
    this.authorized(binding);
    const entry = await this.entry(id);
    return { entry, values: await this.values(id) };
  }
  async edit(
    id: string,
    version: number,
    values: Record<string, string>,
    binding: string,
    operationId?: string,
  ) {
    this.authorized(binding);
    return this.serial(id, async () => {
      const e = await this.entry(id);
      if (
        e.version !== version &&
        !(operationId && !e.temporary && e.version === version + 1)
      )
        throw new PrivateFailure("CONFLICT");
      if (
        Object.keys(values).some(
          (k) => !e.context.fields.some((f) => f.id === k),
        ) ||
        e.context.fields.some(
          (f) => f.required && Object.hasOwn(values, f.id) && !values[f.id],
        )
      )
        throw new PrivateFailure("INVALID");
      const t = this.temporary.get(id);
      if (t) {
        this.putTemporary(
          id,
          { ...t.values, ...values },
          { ...t.entry, version: t.entry.version + 1 },
          t.expires,
        );
      } else await this.vault.update(id, version, values, operationId);
      return { updated: true };
    });
  }
  async remove(id: string, version: number, binding: string) {
    this.authorized(binding);
    return this.serial(id, async () => {
      const e = await this.entry(id);
      if (e.version !== version) throw new PrivateFailure("CONFLICT");
      if (e.temporary) this.dropTemporary(id);
      else await this.vault.delete(id, version);
      return { deleted: true };
    });
  }
  async cancel(id: string) {
    return this.serial(id, async () => {
      await this.metadata.update((d) => {
        const f = d.forms.find((f) => f.id === id);
        if (!f) throw new PrivateFailure("NOT_FOUND");
        if (f.status === "pending") f.status = "cancelled";
      });
      return { cancelled: true };
    });
  }
  async resolve(
    reference: string,
    targetId: string,
    projects: string[] | null,
  ) {
    const e = await this.entry(reference);
    if (
      e.temporary ||
      e.context.purpose !== "mcp-bearer" ||
      e.context.targetId !== targetId ||
      e.context.scope === "conversation" ||
      (e.context.scope === "project" &&
        (!projects ||
          projects.length !== 1 ||
          projects[0] !== e.context.projectId))
    )
      throw new PrivateFailure("DENIED");
    const v = await this.values(reference);
    if (!v.token) throw new PrivateFailure("UNAVAILABLE");
    return v.token;
  }
}
