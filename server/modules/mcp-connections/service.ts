import {
  Client,
  StreamableHTTPClientTransport,
  auth,
  type OAuthClientProvider,
  type OAuthDiscoveryState,
} from "@modelcontextprotocol/client";
import { createHash, randomBytes } from "node:crypto";
import {
  McpConnectionFailure,
  type McpConnections,
  type McpCreate,
  type McpEdit,
  type McpContext,
  type McpRuntimeTool,
  type McpConnectionDetail,
  type McpConnectionView,
} from "../../contracts/mcp-connections.js";
import { ConnectionFiles, type ConnectionRecord } from "./store.js";
import { publicUrl, publicFetch, assertPublicUrl } from "./network.js";
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const sameContext = (r: ConnectionRecord, c: McpContext) =>
  r.enabled &&
  (r.projectIds === null ||
    (c.projectId !== null && r.projectIds.includes(c.projectId)));
const alias = (id: string, name: string) =>
  "mcp_" + id.replaceAll("-", "") + "_" + hash(name).slice(0, 20);
let activeRequests = 0;
type StoredClient = NonNullable<
  Awaited<ReturnType<OAuthClientProvider["clientInformation"]>>
>;
type StoredTokens = NonNullable<
  Awaited<ReturnType<OAuthClientProvider["tokens"]>>
>;
export class RemoteMcpConnections implements McpConnections {
  private readonly files: ConnectionFiles;
  private readonly running = new Map<string, Promise<unknown>>();
  constructor(
    folder: string,
    private readonly origin: string,
    private readonly fetcher: typeof fetch = publicFetch,
    private readonly validateUrl: (
      u: string | URL,
    ) => Promise<unknown> = assertPublicUrl,
  ) {
    this.files = new ConnectionFiles(folder);
  }
  private serial<T>(id: string, work: () => Promise<T>): Promise<T> {
    const prior = this.running.get(id) ?? Promise.resolve(),
      task = prior.catch(() => {}).then(work);
    this.running.set(id, task);
    void task
      .finally(() => {
        if (this.running.get(id) === task) this.running.delete(id);
      })
      .catch(() => {});
    return task;
  }
  private async raw(id: string) {
    const r = (await this.files.read()).items.find((r) => r.id === id);
    if (!r) throw new McpConnectionFailure("NOT_FOUND");
    return r;
  }
  private detail(r: ConnectionRecord): McpConnectionDetail {
    const toolDetails = r.tools.map((t) => ({
      name: t.name,
      description: t.description,
      readOnly: t.readOnly,
      digest: t.digest,
      alias: t.alias,
      access:
        r.grants.find((g) => g.name === t.name && g.digest === t.digest)
          ?.access ?? null,
    }));
    return {
      id: r.id,
      name: r.name,
      url: r.url,
      auth: r.auth,
      clientId: r.clientId ?? null,
      version: r.version,
      enabled: r.enabled,
      projectIds: r.projectIds,
      status: r.status,
      error: r.error,
      checkedAt: r.checkedAt,
      tools: r.tools.length,
      allowedTools: toolDetails.filter((t) => t.access).length,
      truncated: r.truncated,
      toolDetails,
    };
  }
  async list(catalog = false) {
    let total = 0,
      truncated = false;
    const items = (await this.files.read()).items.map((r) => {
      const d = this.detail(r);
      if (catalog) {
        const details = d.toolDetails.slice(0, Math.max(0, 1000 - total));
        total += details.length;
        if (details.length < d.toolDetails.length) truncated = true;
        return { ...d, toolDetails: details };
      }
      const { toolDetails, ...summary } = d;
      void toolDetails;
      return summary as McpConnectionView;
    });
    return { items, truncated };
  }
  async read(id: string) {
    return this.detail(await this.raw(id));
  }
  async create(input: McpCreate) {
    const endpoint = publicUrl(input.url);
    if (endpoint.search) throw new McpConnectionFailure("INVALID");
    await this.validateUrl(endpoint);
    if (input.auth === "bearer" && !input.token?.trim())
      throw new McpConnectionFailure("INVALID");
    if (
      (input.auth !== "bearer" && input.token) ||
      (input.auth !== "oauth" && input.clientId)
    )
      throw new McpConnectionFailure("INVALID");
    const fingerprint = hash(input);
    await this.files.update((items) => {
      const existing = items.find((r) => r.id === input.operationId);
      if (existing) {
        if (existing.creationHash !== fingerprint)
          throw new McpConnectionFailure("CONFLICT");
        return;
      }
      if (items.length >= 24) throw new McpConnectionFailure("LIMIT");
      items.push({
        id: input.operationId,
        name: input.name,
        url: endpoint.href,
        auth: input.auth,
        version: 1,
        authVersion: 0,
        enabled: true,
        projectIds: null,
        status: "disconnected",
        error: null,
        checkedAt: null,
        tools: [],
        truncated: false,
        grants: [],
        creationHash: fingerprint,
        ...(input.token ? { token: input.token } : {}),
        ...(input.clientId ? { clientId: input.clientId } : {}),
      });
    });
    return this.read(input.operationId);
  }
  async edit(id: string, input: McpEdit) {
    await this.files.update((items) => {
      const r = items.find((r) => r.id === id);
      if (!r) throw new McpConnectionFailure("NOT_FOUND");
      if (r.version !== input.expectedVersion)
        throw new McpConnectionFailure("CONFLICT");
      const credentialsChanged =
        (input.auth !== undefined && input.auth !== r.auth) ||
        input.clientId !== undefined;
      if (credentialsChanged) {
        if (input.grants !== undefined)
          throw new McpConnectionFailure("INVALID");
        if (input.auth === "bearer" && !input.token?.trim())
          throw new McpConnectionFailure("INVALID");
        r.auth = input.auth ?? r.auth;
        r.authVersion++;
        r.grants = [];
        r.status = "disconnected";
        r.error = null;
        delete r.oauth;
        delete r.token;
        delete r.clientId;
        if (input.clientId) r.clientId = input.clientId;
      }
      if (input.name !== undefined) r.name = input.name;
      if (input.enabled !== undefined) r.enabled = input.enabled;
      if (input.projectIds !== undefined)
        r.projectIds = [...new Set(input.projectIds ?? [])];
      if (input.projectIds === null) r.projectIds = null;
      if (input.token !== undefined) {
        if (r.auth !== "bearer" || !input.token.trim())
          throw new McpConnectionFailure("INVALID");
        r.token = input.token;
        r.authVersion++;
        r.grants = [];
        r.status = "disconnected";
        r.error = null;
      }
      if (input.grants !== undefined) {
        if (input.token !== undefined)
          throw new McpConnectionFailure("INVALID");
        if (
          new Set(input.grants.map((g) => g.name)).size !== input.grants.length
        )
          throw new McpConnectionFailure("INVALID");
        for (const g of input.grants) {
          const t = r.tools.find(
            (t) => t.name === g.name && t.digest === g.digest,
          );
          if (!t || (g.access === "read" && t.readOnly !== true))
            throw new McpConnectionFailure("CONFLICT");
        }
        r.grants = input.grants;
      }
      r.version++;
    });
    return this.read(id);
  }
  async remove(id: string, version: number) {
    await this.files.update((items) => {
      const index = items.findIndex((r) => r.id === id);
      if (index === -1) return;
      if (items[index]!.version !== version)
        throw new McpConnectionFailure("CONFLICT");
      items.splice(index, 1);
    });
    return { status: "deleted" as const };
  }
  private redact(r: ConnectionRecord, value: unknown) {
    const secrets = [
      r.token,
      ...Object.entries(r.oauth?.tokens ?? {})
        .filter(([k]) =>
          ["access_token", "refresh_token", "id_token"].includes(k),
        )
        .map(([, v]) => v),
      r.oauth?.client?.client_secret,
    ].filter((s): s is string => typeof s === "string" && s.length > 0);
    const text = (value: string) =>
      secrets.reduce((v, s) => v.split(s).join("[secret masqué]"), value);
    const walk = (value: unknown, depth = 0): unknown => {
      if (depth > 40) throw new McpConnectionFailure("LIMIT");
      if (typeof value === "string") return text(value);
      if (Array.isArray(value)) return value.map((v) => walk(v, depth + 1));
      if (value && typeof value === "object")
        return Object.fromEntries(
          Object.entries(value).map(([k, v]) => [text(k), walk(v, depth + 1)]),
        );
      return value;
    };
    return walk(value);
  }
  private async provider(
    r: ConnectionRecord,
    interactive: boolean,
  ): Promise<OAuthClientProvider> {
    let saved = r.oauth ?? {};
    const persist = async (patch: Partial<typeof saved>) => {
      saved = { ...saved, ...patch };
      if (Buffer.byteLength(JSON.stringify(saved)) > 262144)
        throw new McpConnectionFailure("LIMIT");
      r.oauth = saved;
      await this.files.update((items) => {
        const latest = items.find((i) => i.id === r.id);
        if (!latest || latest.authVersion !== r.authVersion)
          throw new McpConnectionFailure("CONFLICT");
        latest.oauth = saved;
      });
    };
    if (
      interactive &&
      (!saved.state || saved.consumed || (saved.expires ?? 0) < Date.now())
    ) {
      delete saved.authorizationUrl;
      delete saved.verifier;
      await persist({
        state: randomBytes(32).toString("hex"),
        expires: Date.now() + 600000,
        consumed: false,
      });
    }
    return {
      redirectUrl: this.origin + "/ui/mcp/oauth/callback",
      clientMetadata: {
        client_name: "Nora",
        redirect_uris: [this.origin + "/ui/mcp/oauth/callback"],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      state: () => saved.state ?? "",
      clientInformation: async (ctx) => {
        if (saved.client) return saved.client as StoredClient;
        if (!r.clientId) return undefined;
        const info = {
          client_id: r.clientId,
          ...(ctx?.issuer ? { issuer: ctx.issuer } : {}),
        };
        if (ctx?.issuer) await persist({ client: info });
        return info;
      },
      saveClientInformation: async (info) =>
        persist({ client: info as unknown as Record<string, unknown> }),
      tokens: () => saved.tokens as StoredTokens | undefined,
      saveTokens: async (tokens) =>
        persist({ tokens: tokens as unknown as Record<string, unknown> }),
      redirectToAuthorization: async (url) => {
        if (!interactive) throw new McpConnectionFailure("AUTH_REQUIRED");
        await this.validateUrl(url);
        await persist({ authorizationUrl: url.href });
      },
      saveCodeVerifier: async (verifier) => persist({ verifier }),
      codeVerifier: () => {
        if (!saved.verifier) throw new McpConnectionFailure("OAUTH_EXPIRED");
        return saved.verifier;
      },
      saveDiscoveryState: async (discovery) =>
        persist({ discovery: discovery as unknown as Record<string, unknown> }),
      discoveryState: () =>
        saved.discovery as unknown as OAuthDiscoveryState | undefined,
    };
  }
  private async use<T>(
    r: ConnectionRecord,
    interactive: boolean,
    work: (client: Client) => Promise<T>,
    onSent?: () => void,
    signal?: AbortSignal,
  ): Promise<T> {
    if (activeRequests >= 4) throw new McpConnectionFailure("LIMIT");
    activeRequests++;
    try {
      return await this.useConnection(r, interactive, work, onSent, signal);
    } finally {
      activeRequests--;
    }
  }
  private async useConnection<T>(
    r: ConnectionRecord,
    interactive: boolean,
    work: (client: Client) => Promise<T>,
    onSent?: () => void,
    signal?: AbortSignal,
  ): Promise<T> {
    const deadline = AbortSignal.any([
      AbortSignal.timeout(16000),
      ...(signal ? [signal] : []),
    ]);
    let calls = 0;
    const fetcher: typeof fetch = async (input, init) => {
      if (deadline.aborted) throw new McpConnectionFailure("DENIED");
      const target = String(input instanceof Request ? input.url : input);
      const endpoint = target === r.url;
      if (endpoint && typeof init?.body === "string") {
        const message = JSON.parse(init.body) as { method?: string };
        if (message.method === "tools/call") {
          if (++calls > 1) throw new McpConnectionFailure("OUTCOME_UNKNOWN");
          onSent?.();
        }
      }
      const response = await this.fetcher(input, {
        ...init,
        redirect: "error",
        signal: AbortSignal.any([
          deadline,
          ...(init?.signal ? [init.signal] : []),
        ]),
      });
      if (
        endpoint &&
        r.auth !== "oauth" &&
        [401, 403].includes(response.status)
      )
        throw new McpConnectionFailure("AUTH_REQUIRED");
      if (response.status >= 300 && response.status < 400)
        throw new McpConnectionFailure("DENIED");
      return response;
    };
    const provider =
      r.auth === "oauth" ? await this.provider(r, interactive) : undefined;
    const transport = new StreamableHTTPClientTransport(new URL(r.url), {
      fetch: fetcher,
      redirectPolicy: "follow",
      requestInit: {
        redirect: "error",
        ...(r.auth === "bearer"
          ? { headers: { Authorization: "Bearer " + r.token } }
          : {}),
      },
      ...(provider ? { authProvider: provider } : {}),
      reconnectionOptions: {
        maxRetries: 0,
        initialReconnectionDelay: 1000,
        maxReconnectionDelay: 1000,
        reconnectionDelayGrowFactor: 1,
      },
    });
    const client = new Client(
      { name: "nora", version: "0.1.0" },
      { capabilities: {} },
    );
    client.onerror = () => {};
    try {
      await client.connect(transport);
      return await work(client);
    } finally {
      await client.close().catch(() => {});
    }
  }
  async refresh(id: string, version: number, authorize = false) {
    return this.serial(id, async () => {
      let r = await this.raw(id);
      if (r.version !== version) throw new McpConnectionFailure("CONFLICT");
      if (authorize && r.auth !== "oauth")
        throw new McpConnectionFailure("INVALID");
      if (authorize) {
        await this.files.update((items) => {
          const v = items.find((i) => i.id === id)!;
          if (v.version !== version) throw new McpConnectionFailure("CONFLICT");
          v.oauth = {};
          v.authVersion++;
          v.version++;
          v.grants = [];
          v.status = "auth_required";
        });
        r = await this.raw(id);
      }
      try {
        const tools = await this.use(r, true, async (client) => {
          let page = await client.request({ method: "tools/list", params: {} }),
            count = 1;
          const found = [...page.tools],
            seen = new Set<string>();
          while (
            page.nextCursor &&
            found.length < 300 &&
            count < 10 &&
            !seen.has(page.nextCursor)
          ) {
            seen.add(page.nextCursor);
            page = await client.listTools({ cursor: page.nextCursor });
            found.push(...page.tools);
            count++;
          }
          let bytes = 0,
            truncated = !!page.nextCursor || found.length > 300;
          const usable = [];
          for (const t of new Map(found.map((t) => [t.name, t])).values()) {
            if (usable.length >= 300) {
              truncated = true;
              break;
            }
            const safe = this.redact(r, {
              name: t.name,
              description: (t.description ?? "").slice(0, 2000),
              inputSchema: t.inputSchema,
              readOnly:
                typeof t.annotations?.readOnlyHint === "boolean"
                  ? t.annotations.readOnlyHint
                  : null,
            }) as {
              name: string;
              description: string;
              inputSchema: Record<string, unknown>;
              readOnly: boolean | null;
            };
            const serialized = JSON.stringify(safe);
            if (
              safe.name.length > 200 ||
              Buffer.byteLength(JSON.stringify(safe.inputSchema)) > 16000 ||
              bytes + Buffer.byteLength(serialized) > 1000000
            ) {
              truncated = true;
              continue;
            }
            bytes += Buffer.byteLength(serialized);
            usable.push({
              ...safe,
              digest: hash(safe),
              alias: alias(id, safe.name),
            });
          }
          return { items: usable, truncated };
        });
        await this.files.update((items) => {
          const latest = items.find((i) => i.id === id);
          if (!latest || latest.authVersion !== r.authVersion)
            throw new McpConnectionFailure("CONFLICT");
          const changed = hash(latest.tools) !== hash(tools.items);
          latest.tools = tools.items;
          latest.truncated = tools.truncated;
          latest.grants = latest.grants.filter((g) =>
            tools.items.some((t) => t.name === g.name && t.digest === g.digest),
          );
          if (changed) latest.version++;
          latest.status = "connected";
          latest.error = null;
          latest.checkedAt = new Date().toISOString();
        });
      } catch (e) {
        if (
          e instanceof McpConnectionFailure &&
          ["CONFLICT", "NOT_FOUND"].includes(e.code)
        )
          throw e;
        await this.files.update((items) => {
          const latest = items.find((i) => i.id === id);
          if (!latest || latest.authVersion !== r.authVersion)
            throw new McpConnectionFailure("CONFLICT");
          const code =
            e instanceof McpConnectionFailure ? e.code : "UNAVAILABLE";
          const authNeeded =
            code === "AUTH_REQUIRED" ||
            (latest.auth === "oauth" && !!latest.oauth?.authorizationUrl);
          latest.status = authNeeded ? "auth_required" : "error";
          latest.error = authNeeded ? "AUTH_REQUIRED" : code;
          latest.checkedAt = new Date().toISOString();
        });
      }
      const current = await this.raw(id),
        authorizationUrl =
          current.status === "auth_required"
            ? current.oauth?.authorizationUrl
            : undefined;
      return {
        ...this.detail(current),
        ...(authorizationUrl ? { authorizationUrl } : {}),
      };
    });
  }
  async finish(input: Parameters<McpConnections["finish"]>[0]) {
    const match = (await this.files.read()).items.find(
      (r) => r.oauth?.state === input.state,
    );
    if (!match) throw new McpConnectionFailure("OAUTH_EXPIRED");
    await this.serial(match.id, async () => {
      const r = await this.raw(match.id);
      if (
        !r.oauth?.state ||
        r.oauth.state !== input.state ||
        r.oauth.consumed ||
        !r.oauth.expires ||
        r.oauth.expires < Date.now() ||
        !r.oauth.authorizationUrl
      )
        throw new McpConnectionFailure("OAUTH_EXPIRED");
      await this.files.update((items) => {
        const item = items.find((i) => i.id === r.id)!;
        item.oauth!.consumed = true;
      });
      if (input.error || !input.code)
        throw new McpConnectionFailure("AUTH_REQUIRED");
      r.oauth!.consumed = true;
      const provider = await this.provider(r, false);
      try {
        const status = await auth(provider, {
          serverUrl: r.url,
          authorizationCode: input.code,
          ...(input.iss ? { iss: input.iss } : {}),
          fetchFn: this.fetcher,
        });
        if (status !== "AUTHORIZED")
          throw new McpConnectionFailure("AUTH_REQUIRED");
        await this.files.update((items) => {
          const item = items.find((i) => i.id === r.id);
          if (!item || item.authVersion !== r.authVersion)
            throw new McpConnectionFailure("CONFLICT");
          if (item.oauth) {
            delete item.oauth.state;
            delete item.oauth.verifier;
            delete item.oauth.authorizationUrl;
            delete item.oauth.expires;
          }
          item.status = "disconnected";
          item.error = null;
        });
      } catch (e) {
        if (e instanceof McpConnectionFailure) throw e;
        throw new McpConnectionFailure("AUTH_REQUIRED");
      }
    });
    const latest = await this.raw(match.id);
    await this.refresh(latest.id, latest.version);
    return { connectionId: match.id };
  }
  async catalog(context: McpContext): Promise<McpRuntimeTool[]> {
    const selected = (await this.files.read()).items
      .filter((r) => sameContext(r, context) && r.status === "connected")
      .flatMap((r) =>
        r.tools.flatMap((t) => {
          const g = r.grants.find(
            (g) => g.name === t.name && g.digest === t.digest,
          );
          if (!g || (context.policy === "read-only" && g.access !== "read"))
            return [];
          return [
            {
              name: t.alias,
              description: (
                "MCP " +
                r.name +
                " · " +
                t.name +
                ". " +
                t.description
              ).slice(0, 2000),
              inputSchema: t.inputSchema,
              connectionId: r.id,
              remoteName: t.name,
              digest: t.digest,
              version: r.version,
              access: g.access,
            },
          ];
        }),
      );
    if (selected.length > 32) throw new McpConnectionFailure("LIMIT");
    return selected;
  }
  async call(
    input: Parameters<McpConnections["call"]>[0],
  ): Promise<Record<string, unknown>> {
    return this.serial(input.connectionId, async () => {
      if (input.signal?.aborted) throw new McpConnectionFailure("DENIED");
      const r = await this.raw(input.connectionId),
        t = r.tools.find(
          (t) => t.name === input.remoteName && t.digest === input.digest,
        ),
        g = r.grants.find(
          (g) => g.name === input.remoteName && g.digest === input.digest,
        );
      if (
        r.version !== input.version ||
        !sameContext(r, input.context) ||
        r.status !== "connected" ||
        !t ||
        !g ||
        (input.context.policy === "read-only" && g.access !== "read")
      )
        throw new McpConnectionFailure("DENIED");
      const file = "call-" + hash({ id: r.id, call: input.callId }) + ".json";
      const fingerprint = hash({
        tool: t.name,
        digest: t.digest,
        args: input.arguments,
        context: input.context,
      });
      const previous = await this.files.receipt(file);
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new McpConnectionFailure("CONFLICT");
        if (previous.status === "succeeded" && previous.result)
          return previous.result;
        throw new McpConnectionFailure("OUTCOME_UNKNOWN");
      }
      await this.files.writePrivate(
        file,
        JSON.stringify({
          status: "running",
          fingerprint,
          tool: t.name,
          createdAt: new Date().toISOString(),
        }),
        true,
      );
      let sent = false;
      try {
        const result = await this.use(
          r,
          false,
          (client) =>
            client.callTool({ name: t.name, arguments: input.arguments }),
          () => {
            sent = true;
          },
          input.signal,
        );
        if (g.access === "write" && result.isError)
          throw new McpConnectionFailure("OUTCOME_UNKNOWN");
        const safe = this.redact(r, result) as Record<string, unknown>;
        if (Buffer.byteLength(JSON.stringify(safe)) > 90000)
          throw new McpConnectionFailure("LIMIT");
        await this.files.writePrivate(
          file,
          JSON.stringify({ status: "succeeded", fingerprint, result: safe }),
        );
        return safe;
      } catch (e) {
        const unknown = sent && g.access === "write";
        await this.files
          .writePrivate(
            file,
            JSON.stringify({
              status: unknown ? "unknown" : "failed",
              fingerprint,
            }),
          )
          .catch(() => {});
        if (unknown) throw new McpConnectionFailure("OUTCOME_UNKNOWN");
        if (e instanceof McpConnectionFailure) throw e;
        throw new McpConnectionFailure("UNAVAILABLE");
      }
    });
  }
}
