import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import {
  DataFailure,
  type DataMethod,
} from "../server/contracts/remote-data.js";
import { mcpFixture } from "./fixtures/mcp-server.js";
import { managedId } from "../server/modules/mcp-connections/managed.js";
import { DeviceAccount } from "../server/modules/accounts/device-account.js";
test("Wallets gateway exposes authenticated, bounded public reads only and strips recovery data", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-wallets-web-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const cookie = auth.cookie(await auth.issue());
  const id = randomUUID(),
    backupId = randomUUID(),
    calls: { method: DataMethod; args: Record<string, unknown> }[] = [];
  let malformed = false;
  let malformedPrice = false;
  let failure: ConstructorParameters<typeof DataFailure>[0] | undefined;
  const wallet = {
    id,
    label: "Synthetic",
    family: "evm",
    addresses: [{ networkId: "eip155:1", address: "0x" + "a".repeat(40) }],
    signing: ["message"],
    backupId,
    sourceLabel: "Local",
    verifiedAt: new Date().toISOString(),
    recoveryKey: "PRIVATE-SENTINEL",
    encrypted: "PRIVATE-SENTINEL",
  };
  const backup = {
    id: backupId,
    revision: backupId,
    sourceLabel: "Local",
    createdAt: wallet.verifiedAt,
    verifiedAt: wallet.verifiedAt,
    status: "verified",
    walletCount: 1,
    networkCount: 0,
    archived: false,
    version: 2,
    catalogue: { wallets: [wallet], networks: [] },
    archive: { recoveryKey: "PRIVATE-SENTINEL" },
  };
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin: "http://127.0.0.1:1",
    apiToken: "fixture",
    remoteData: {
      status: async () => ({ services: [] }),
      call: async (method, args) => {
        calls.push({ method, args });
        if (malformed) return {};
        if (failure) throw new DataFailure(failure);
        if (method === "wallets_assets")
          return {
            walletId: id,
            networks: [
              {
                networkId: "eip155:1",
                networkLabel: "Ethereum",
                status: "available",
                observedAt: wallet.verifiedAt,
                coverage: "Test",
                assets: [
                  {
                    usd: {
                      price: "2.5",
                      value: malformedPrice ? "NaN" : "0.0225179981368524825",
                      source: "DefiLlama",
                      asOf: wallet.verifiedAt,
                      recoveryKey: "PRIVATE-SENTINEL",
                    },
                    id: "native",
                    symbol: "ETH",
                    raw: "9007199254740993",
                    decimals: 18,
                    amount: "0.009007199254740993",
                    recoveryKey: "PRIVATE-SENTINEL",
                  },
                ],
                rpc: "PRIVATE-SENTINEL",
              },
            ],
          };
        if (method === "wallets_get") return wallet;
        if (method === "wallets_backup_get") return backup;
        return {
          items: [method === "wallets_list" ? wallet : backup],
          nextCursor: null,
          recoveryKey: "PRIVATE-SENTINEL",
        };
      },
    },
  });
  const get = (url: string) => app.inject({ url, headers: { cookie } });
  try {
    assert.equal((await app.inject({ url: "/ui/wallets" })).statusCode, 401);
    for (const [url, method] of [
      ["/ui/wallets?query=EVM&family=evm&limit=2", "wallets_list"],
      ["/ui/wallets/" + id, "wallets_get"],
      [
        "/ui/wallets/" + id + "/assets?networkId=eip155:1&refresh=true",
        "wallets_assets",
      ],
      ["/ui/wallets/backups?archived=true", "wallets_backups_list"],
      ["/ui/wallets/backups/" + backupId, "wallets_backup_get"],
    ]) {
      const r = await get(url!);
      assert.equal(r.statusCode, 200);
      assert.equal(calls.at(-1)?.method, method);
      assert.ok(!r.body.includes("PRIVATE-SENTINEL"));
      assert.ok(!r.body.includes("recoveryKey"));
    }
    const quoted = await get("/ui/wallets/" + id + "/assets");
    assert.equal(
      quoted.json().networks[0].assets[0].usd.value,
      "0.0225179981368524825",
    );
    malformedPrice = true;
    assert.equal((await get("/ui/wallets/" + id + "/assets")).statusCode, 503);
    malformedPrice = false;
    for (const url of [
      "/ui/wallets?limit=999",
      "/ui/wallets?archived=maybe",
      "/ui/wallets/" + id + "/assets?url=https://arbitrary.test",
      "/ui/wallets?userId=" + randomUUID(),
      "/ui/wallets?method=wallets_sign",
      "/ui/wallets/backups?archived=garbage",
      "/ui/wallets/not-a-uuid",
    ]) {
      const before = calls.length;
      assert.equal((await get(url)).statusCode, 400);
      assert.equal(calls.length, before);
    }
    assert.equal(
      (
        await app.inject({
          url: "/ui/wallets/recovery/read",
          method: "POST",
          headers: { cookie, origin: "https://nora.test" },
          payload: { id },
        })
      ).statusCode,
      404,
    );
    for (const [code, status] of [
      ["DATA_AUTH_REQUIRED", 412],
      ["DATA_NOT_FOUND", 404],
      ["DATA_UNAVAILABLE", 503],
    ] as const) {
      failure = code;
      assert.equal((await get("/ui/wallets/" + id)).statusCode, status);
    }
    failure = undefined;
    malformed = true;
    for (const url of [
      "/ui/wallets",
      "/ui/wallets/" + id,
      "/ui/wallets/backups",
      "/ui/wallets/backups/" + backupId,
      "/ui/wallets/" + id + "/assets",
    ])
      assert.equal((await get(url)).statusCode, 503);
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});
test("Wallets managed connection routes application reads without giving model tools or recovery rights", async () => {
  const f = await mcpFixture();
  let token: string | null = "private-wallets";
  const m = f.managed(async () => [
    {
      service: "wallets",
      url: "https://mcp.example.test/wallets",
      credential: token
        ? { url: "https://mcp.example.test/wallets", token }
        : null,
      legacyReads: [],
    },
  ]);
  try {
    const list = await m.list(true);
    assert.equal(list.items.length, 1);
    const id = managedId("wallets");
    assert.equal((await m.read(id)).managedService, "wallets");
    assert.equal(
      (await m.catalog({ policy: "read-only", projectId: null })).length,
      0,
    );
    const result = await m.dataCall("wallets_list", {});
    assert.equal(result.method, "wallets_list");
    assert.ok(!JSON.stringify(result).includes("private-wallets"));
    await assert.rejects(
      m.dataCall("wallets_sign" as DataMethod, {}),
      (e) => e instanceof DataFailure && e.code === "DATA_INVALID",
    );
    const record = await m.read(id);
    await m.edit(id, { expectedVersion: record.version, enabled: false });
    await assert.rejects(
      m.dataCall("wallets_list", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_CONNECTION_REQUIRED",
    );
    token = null;
    assert.equal((await m.list(true)).items[0]?.configured, false);
  } finally {
    await f.close();
  }
});
test("Wallets optional account credentials remain private, account-bound and independently disconnectable", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-wallets-account-")),
    owner = randomUUID(),
    token = "nmc_" + "w".repeat(43);
  try {
    const services = Object.fromEntries(
      ["projects", "memory", "conversations", "wallets"].map((name) => [
        name,
        { url: "https://mcps.natio.re/" + name, token },
      ]),
    );
    await writeFile(
      path.join(folder, "installation.json"),
      JSON.stringify({
        version: 2,
        installationId: randomUUID(),
        server: "https://mcps.natio.re",
        account: { id: owner, email: "synthetic@example.test" },
        services,
      }),
      { mode: 0o600 },
    );
    const account = new DeviceAccount(folder);
    await account.init();
    assert.ok(account.state().services?.includes("wallets"));
    assert.equal(account.credential("wallets")?.token, token);
    assert.ok(!JSON.stringify(account.state()).includes(token));
    assert.equal(
      await DeviceAccount.binding(folder, "wallets", randomUUID()),
      null,
    );
    assert.equal(
      (await account.disconnectService("wallets")).status,
      "disconnected",
    );
    assert.equal(account.credential("wallets"), null);
    assert.ok(account.credential("memory"));
    const saved = JSON.parse(
      await readFile(path.join(folder, "installation.json"), "utf8"),
    );
    assert.ok(saved.disconnected.includes("wallets"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
