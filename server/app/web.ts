import { toolArgumentsValidator } from "../modules/tool-validation/ajv/index.js";
import { LocalAdministration } from "../modules/mcp-connections/local-administration.js";
import { PrivateValues } from "../application/private-values.js";
import { PrivateFiles } from "../modules/private-values/files/index.js";
import { PrivateVaultClient } from "../modules/private-values/vault/index.js";
import { AccountLibrary } from "../application/library.js";
import { FileLibraryState } from "../modules/library/state.js";
import { McpLibraryRemote } from "../modules/library/remote.js";
import { NoraLibrarySources } from "../modules/library/source.js";
import { LocalSkillArchiveClient } from "../modules/engine-setup/skill-archive-client.js";
import { LibraryFailure } from "../contracts/library.js";
import { Attachments } from "../application/attachments.js";
import { LocalAttachmentsClient } from "../modules/engine-setup/attachments-client.js";
import { WorkspaceFiles } from "../application/workspace-files.js";
import { LocalWorkspaceFileClient } from "../modules/engine-setup/files-client.js";
import { FileFailure } from "../contracts/workspace-files.js";
import { RemoteMcpConnections } from "../modules/mcp-connections/service.js";
import { runPushCycle } from "../application/push-cycle.js";
import {
  webPushSender,
  vapidSchema,
} from "../modules/notifications/web-push.js";
import { pushQueue } from "../modules/notifications/api-client.js";
import { setTimeout as delay } from "node:timers/promises";
import { LocalProjectWorkspaceClient } from "../modules/engine-setup/workspaces-client.js";
import { LocalSkills } from "../modules/engine-setup/skills-client.js";
import { LocalNativeVoice } from "../modules/engine-setup/voice-client.js";
import { LocalMcpPolicy } from "../modules/mcp-connections/data/policy.js";
import path from "node:path";
import { LocalEngineSetup } from "../modules/engine-setup/client.js";
import { LocalAccountProfiles } from "../modules/accounts/profiles.js";
import { readPrivate } from "./config.js";
import { BrowserAuth } from "../interfaces/http/browser-auth.js";
import { buildBrowser } from "../interfaces/http/browser.js";
async function main() {
  const origin = process.env.NORA_WEB_ORIGIN;
  if (!origin || !origin.startsWith("https://"))
    throw Error("HTTPS origin required");
  const folder = process.env.NORA_WEB_STATE ?? "/var/lib/nora/web";
  const auth = new BrowserAuth(folder);
  const accounts = new LocalAccountProfiles(path.join(folder, "account"));
  await accounts.init();
  await auth.init();
  const token = await readPrivate(
    process.env.NORA_WEB_TOKEN_FILE ?? "/etc/nora/web-api-token",
  );
  const pushKeys = process.env.NORA_PUSH_KEY_FILE
    ? vapidSchema.parse(
        JSON.parse(await readPrivate(process.env.NORA_PUSH_KEY_FILE)),
      )
    : null;
  const legacy = accounts.legacyAccount();
  if (legacy) {
    const response = await fetch("http://127.0.0.1:8787/v1/profiles/legacy", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ accountId: legacy }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Profile initialization failed");
  }
  const originResponse = await fetch(
    "http://127.0.0.1:8787/v1/profiles/cache-origin",
    {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!originResponse.ok) throw Error("Profile migration metadata unavailable");
  const legacyOrigin = (await originResponse.json()) as {
    accountId: string | null;
  };
  const policies = new Map<string, LocalMcpPolicy>();
  const policy = () => {
    const folder = accounts.policyFolder();
    let p = policies.get(folder);
    if (!p) {
      p = new LocalMcpPolicy(path.join(folder, "mcp-policy.json"));
      policies.set(folder, p);
    }
    return p;
  };
  const privateServices = new Map<string, PrivateValues>();
  const privateValues = () => {
    const folder = accounts.policyFolder();
    let v = privateServices.get(folder);
    if (!v) {
      const files = new PrivateFiles(path.join(folder, "private-values"));
      v = new PrivateValues(
        files,
        new PrivateVaultClient(
          () => files.credential(),
          (c) => files.saveCredential(c),
        ),
        () => {
          if (accounts.policyFolder() !== folder)
            throw Error("Profile changed");
          return connections();
        },
      );
      privateServices.set(folder, v);
    }
    return v;
  };
  const mcpConnections = new Map<string, RemoteMcpConnections>();
  const currentProfile = () => accounts.state().account?.id;
  const connections = () => {
    const folder = accounts.policyFolder();
    let manager = mcpConnections.get(folder);
    if (!manager) {
      manager = new RemoteMcpConnections(
        path.join(folder, "mcp-connections"),
        origin,
        undefined,
        undefined,
        async () => {
          if (accounts.policyFolder() !== folder)
            throw Error("Profile changed");
          const legacy = await policy().status();
          return (
            [
              "projects",
              "conversations",
              "memory",
              "vault",
              "library",
              "wallets",
            ] as const
          ).map((service) => ({
            service,
            url: accounts.state().server + "/" + service,
            credential: accounts.credential(service),
            legacyReads:
              service === "projects" && legacy.projectTools
                ? ["projects_search", "projects_overview"]
                : service === "memory" && legacy.memoryTools
                  ? ["memory_search", "memory_get"]
                  : [],
          }));
        },
        (ref, target, projects) => {
          if (accounts.policyFolder() !== folder)
            throw Error("Profile changed");
          return privateValues().resolve(ref, target, projects);
        },
      );
      manager.localAdministration = new LocalAdministration(
        currentProfile,
        toolArgumentsValidator(),
      );
      mcpConnections.set(folder, manager);
    }
    return manager;
  };
  const remoteData = {
    status: () => connections().dataStatus(),
    call: (
      method: import("../contracts/remote-data.js").DataMethod,
      args: Record<string, unknown>,
    ) => connections().dataCall(method, args),
  };
  const libraries = new Map<string, AccountLibrary>();
  const library = () => {
    const owner = currentProfile();
    if (!owner) throw new LibraryFailure("CONNECTION_REQUIRED");
    let value = libraries.get(owner);
    if (!value) {
      const assertOwner = () => {
        if (currentProfile() !== owner)
          throw new LibraryFailure("CONNECTION_REQUIRED");
      };
      const api = {
        call: async <T>(endpoint: string, body?: unknown): Promise<T> => {
          assertOwner();
          const response = await fetch("http://127.0.0.1:8787" + endpoint, {
            method: body === undefined ? "GET" : "POST",
            headers: {
              Authorization: "Bearer " + token,
              "X-Nora-Profile": owner,
              ...(body === undefined
                ? {}
                : { "Content-Type": "application/json" }),
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            redirect: "error",
            signal: AbortSignal.timeout(30000),
          });
          if (!response.ok)
            throw new LibraryFailure(
              response.status === 409
                ? "CONFLICT"
                : response.status === 404
                  ? "NOT_FOUND"
                  : response.status === 400
                    ? "INVALID"
                    : "UNAVAILABLE",
            );
          return response.json() as Promise<T>;
        },
      };
      value = new AccountLibrary(
        new FileLibraryState(path.join(accounts.policyFolder(), "library")),
        new NoraLibrarySources(
          new LocalSkillArchiveClient(undefined, () => {
            assertOwner();
            return owner;
          }),
          api,
        ),
        new McpLibraryRemote(
          {
            call: (method, args) => {
              assertOwner();
              return connections().dataCall(method, args);
            },
          },
          () => {
            assertOwner();
            return !!accounts.credential("library");
          },
        ),
      );
      libraries.set(owner, value);
    }
    return value;
  };
  const asOwner = <T>(owner: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      void accounts
        .run(owner, () => {
          void work().then(resolve, reject);
        })
        .catch(reject);
    });
  const sessionAccess = {
    session: async (id: string) => {
      const profile = currentProfile();
      const response = await fetch(
        "http://127.0.0.1:8787/v1/sessions/" + encodeURIComponent(id),
        {
          headers: {
            Authorization: "Bearer " + token,
            ...(profile ? { "X-Nora-Profile": profile } : {}),
          },
          redirect: "error",
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok)
        throw new FileFailure(
          response.status === 404 ? "FILE_NOT_FOUND" : "FILE_UNAVAILABLE",
        );
      return response.json() as Promise<
        import("../contracts/mission.js").Conversation
      >;
    },
  };
  const app = buildBrowser({
    origin,
    library,
    workspaceFiles: new WorkspaceFiles(
      sessionAccess,
      new LocalWorkspaceFileClient(currentProfile),
    ),
    attachments: new Attachments(
      sessionAccess,
      new LocalAttachmentsClient(currentProfile),
    ),
    mcpConnections: connections,
    localMcps: () => connections().localAdministration!.inventory(),
    privateValues,
    ...(pushKeys ? { pushPublicKey: pushKeys.publicKey } : {}),
    auth,
    accounts,
    profiles: accounts,
    ...(legacyOrigin.accountId
      ? { legacyBrowserOwnerId: legacyOrigin.accountId }
      : {}),
    nativeVoice: new LocalNativeVoice(undefined, currentProfile),
    mcpPolicy: {
      status: () => connections().modelPolicy(),
      save: (...args) => connections().saveModelPolicy(...args),
    },
    remoteData,
    connectHistory: (password, replace) =>
      accounts.connectHistory(password, replace),
    engineSetup: new LocalEngineSetup(undefined, currentProfile),
    skills: new LocalSkills(undefined, currentProfile),
    skillPackages: new LocalSkills(undefined, currentProfile),
    projectWorkspaces: new LocalProjectWorkspaceClient(
      undefined,
      currentProfile,
    ),
    apiToken: await readPrivate(
      process.env.NORA_WEB_TOKEN_FILE ?? "/etc/nora/web-api-token",
    ),
    apiOrigin: "http://127.0.0.1:8787",
  });
  const stopPush = new AbortController();
  let dispatcher = Promise.resolve();
  let libraryCycle = Promise.resolve();
  let libraryDirty = true;
  app.addHook("onResponse", async (req, res) => {
    if (
      res.statusCode < 400 &&
      req.method !== "GET" &&
      /^\/ui\/(?:skills|team|personas|preferences|account)\b/.test(req.url)
    )
      libraryDirty = true;
  });
  app.addHook("onClose", async () => {
    stopPush.abort();
    await dispatcher;
    await libraryCycle;
    await Promise.all([...libraries.values()].map((l) => l.close()));
  });
  await app.listen({ host: "127.0.0.1", port: 8788 });
  dispatcher = pushKeys
    ? (async () => {
        const queue = pushQueue("http://127.0.0.1:8787", token),
          sender = webPushSender(pushKeys, origin);
        while (!stopPush.signal.aborted) {
          try {
            await runPushCycle(queue, sender, (hash, owner) =>
              auth.validBinding(hash, owner),
            );
          } catch {
            console.error('{"event":"push_cycle_failed"}');
          }
          await delay(5000, undefined, { signal: stopPush.signal }).catch(
            () => {},
          );
        }
      })()
    : Promise.resolve();

  libraryCycle = (async () => {
    let scanned = 0;
    while (!stopPush.signal.aborted) {
      if (libraryDirty || Date.now() - scanned >= 60000) {
        libraryDirty = false;
        scanned = Date.now();
        const owners = await accounts.list().catch(() => ({ items: [] }));
        for (const owner of owners.items) {
          if (stopPush.signal.aborted) break;
          await asOwner(owner.id, async () => {
            const current = library();
            const status = await current.status();
            if (
              status.job?.status === "queued" ||
              status.job?.status === "running"
            )
              await current.resume();
            else if (status.job?.status !== "failed") await current.sync();
          }).catch(() => undefined);
        }
      }
      await delay(5000, undefined, { signal: stopPush.signal }).catch(
        () => undefined,
      );
    }
  })();

  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void app.close();
    });
}
main().catch(() => {
  console.error('{"event":"web_startup_failed"}');
  process.exitCode = 1;
});
