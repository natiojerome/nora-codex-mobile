import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { CodexSetup } from "../server/modules/engines/codex/setup.js";
test("Provider status: independent checks run concurrently, identical checks are shared and a replaced key is verified", async () => {
  const folder = await mkdtemp(
    path.join(os.tmpdir(), "nora-verify-concurrency-"),
  );
  const file = path.join(folder, "engine/runtime.json"),
    fixture = path.join(folder, "fixture");
  await mkdir(path.dirname(file), { mode: 0o700 });
  await writeFile(
    fixture,
    [
      "#!/usr/bin/env node",
      "const rl=require('node:readline').createInterface({input:process.stdin});",
      "rl.on('line',line=>{const m=JSON.parse(line);if(m.id!==undefined)process.stdout.write(JSON.stringify({id:m.id,result:m.method==='account/read'?{account:null}:{userAgent:'test/0.167.0'}})+'\\n');});",
    ].join("\n"),
    { mode: 0o700 },
  );
  for (const name of ["openai.key", "openrouter.key"])
    await writeFile(
      path.join(path.dirname(file), name),
      "synthetic-provider-secret",
      { mode: 0o600 },
    );
  const requests: { url: string; resolve: (response: Response) => void }[] = [];
  let closing = false;
  const engine = new CodexSetup(
    {
      command: fixture,
      cwd: folder,
      env: { PATH: process.env.PATH },
      profileFile: file,
      idle: async () => true,
      timeoutMs: 5000,
      maxFrameBytes: 100000,
    },
    async (url) =>
      closing
        ? Promise.resolve(new Response("{}", { status: 503 }))
        : new Promise<Response>((resolve) =>
            requests.push({ url: String(url), resolve }),
          ),
  );
  const statuses = [engine.status(), engine.status()];
  try {
    for (let i = 0; i < 200 && requests.length < 2; i++) await delay(10);
    assert.equal(
      requests.length,
      2,
      "both providers must start before either response is available",
    );
    assert.equal(
      new Set(requests.map((r) => r.url)).size,
      2,
      "simultaneous callers must share each verification",
    );
    requests.forEach((r) => r.resolve(new Response('{"data":{}}')));
    for (const status of await Promise.all(statuses)) {
      assert.equal(status.available, true);
      assert.equal(status.version, "0.167.0");
      assert(
        status.providers
          .filter((p) => p.id !== "chatgpt")
          .every((p) => p.connected),
      );
    }
    await engine.status();
    assert.equal(requests.length, 2);
    await writeFile(
      path.join(path.dirname(file), "openrouter.key"),
      "replacement-synthetic-secret",
      { mode: 0o600 },
    );
    const changed = engine.status();
    statuses.push(changed);
    for (let i = 0; i < 200 && requests.length < 3; i++) await delay(10);
    assert.equal(
      requests.length,
      3,
      "the previous key's success must not authenticate the replacement",
    );
    requests[2]!.resolve(new Response("{}", { status: 401 }));
    const status = await changed;
    assert.equal(
      status.providers.find((p) => p.id === "openrouter")?.connected,
      false,
    );
    assert.equal(
      status.providers.find((p) => p.id === "openai-api")?.connected,
      true,
    );
  } finally {
    closing = true;
    requests.forEach((r) => r.resolve(new Response("{}", { status: 503 })));
    await Promise.allSettled(statuses);
    await engine.close();
    await rm(folder, { recursive: true, force: true });
  }
});
