import {
  PrivateFailure,
  type PrivateContext,
  type PrivateEntry,
  type PrivateVault,
} from "../../../contracts/private-values.js";
export class PrivateVaultClient implements PrivateVault {
  constructor(
    private readonly load: () => Promise<{ url: string; token: string } | null>,
    private readonly save: (c: { url: string; token: string }) => Promise<void>,
    private readonly transport: typeof fetch = fetch,
  ) {}
  async configured() {
    return !!(await this.load());
  }
  connect(c: { url: string; token: string }) {
    return this.save(c);
  }
  private async call(action: string, body: object): Promise<any> {
    const c = await this.load();
    if (!c) throw new PrivateFailure("CONNECTION_REQUIRED");
    const u = new URL(c.url);
    if (
      u.protocol !== "https:" ||
      u.pathname !== "/vault" ||
      u.username ||
      u.password ||
      u.search ||
      u.hash
    )
      throw new PrivateFailure("DENIED");
    try {
      const r = await this.transport(c.url + "/private/" + action, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + c.token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) {
        await r.body?.cancel();
        throw new PrivateFailure(
          r.status === 403 || r.status === 401
            ? "CONNECTION_REQUIRED"
            : r.status === 404
              ? "NOT_FOUND"
              : r.status === 409
                ? "CONFLICT"
                : "UNAVAILABLE",
        );
      }
      const reader = r.body?.getReader();
      if (!reader) throw new PrivateFailure("UNAVAILABLE");
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 4194304) throw new PrivateFailure("UNAVAILABLE");
          chunks.push(value);
        }
      } finally {
        await reader.cancel();
      }
      return JSON.parse(Buffer.concat(chunks).toString());
    } catch (e) {
      if (e instanceof PrivateFailure) throw e;
      throw new PrivateFailure("UNAVAILABLE");
    }
  }
  async list(): Promise<PrivateEntry[]> {
    const r = await this.call("list", {});
    return r.items;
  }
  create(
    operationId: string,
    label: string,
    context: PrivateContext,
    values: Record<string, string>,
  ) {
    return this.call("create", { operationId, label, context, values });
  }
  async read(id: string) {
    return (await this.call("read", { id })).values as Record<string, string>;
  }
  async update(
    id: string,
    expectedVersion: number,
    values: Record<string, string>,
    operationId?: string,
  ) {
    await this.call("update", {
      id,
      expectedVersion,
      values,
      ...(operationId ? { operationId } : {}),
    });
  }
  async delete(id: string, expectedVersion: number) {
    await this.call("delete", { id, expectedVersion });
  }
}
