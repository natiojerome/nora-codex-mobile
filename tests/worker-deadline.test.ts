import test from "node:test";
import assert from "node:assert/strict";
import { Worker } from "../server/application/worker.js";
import { loadConfig } from "../server/app/config.js";
import type { MissionStore, Engine } from "../server/contracts/ports.js";
import type { Claim, AttemptOutcome } from "../server/contracts/mission.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";

test("Total duration is opt-in; zero is supported and invalid timer values are rejected", () => {
  const env = { NORA_DATABASE_URL: "postgresql://test:test@localhost/test" };
  assert.equal(loadConfig(env).NORA_MISSION_TIMEOUT_MS, 0);
  assert.equal(
    loadConfig({ ...env, NORA_MISSION_TIMEOUT_MS: "0" })
      .NORA_MISSION_TIMEOUT_MS,
    0,
  );
  assert.equal(
    loadConfig({ ...env, NORA_MISSION_TIMEOUT_MS: "300000" })
      .NORA_MISSION_TIMEOUT_MS,
    300000,
  );
  for (const value of ["-1", "0.1", "invalid", "2147483648"])
    assert.throws(() => loadConfig({ ...env, NORA_MISSION_TIMEOUT_MS: value }));
});
for (const mode of [
  "active",
  "explicit",
  "cancel",
  "shutdown",
  "lease",
] as const)
  test("Worker duration and interruption: " + mode, async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    const claim = {
      mission: {
        id: "fixture",
        attempt: 1,
        workspace: "fixture",
        policy: "workspace-write",
      },
      token: "fenced",
      checkpoint: null,
    } as Claim;
    const outcomes: AttemptOutcome[] = [];
    let ready!: () => void,
      complete!: (s: string) => void,
      activeSignal!: AbortSignal;
    const started = new Promise<void>((r) => (ready = r));
    const store = {
      claim: async () => claim,
      heartbeat: async () => {
        if (mode === "lease") throw Error("Lease lost");
        return { cancelRequested: mode === "cancel" };
      },
      finish: async (_claim: Claim, outcome: AttemptOutcome) => {
        outcomes.push(outcome);
      },
    } as unknown as MissionStore;
    const engine: Engine = {
      capabilities: codexCapabilities,
      execute: async (input) =>
        new Promise<string>((resolve, reject) => {
          activeSignal = input.signal;
          complete = resolve;
          input.signal.addEventListener(
            "abort",
            () => reject(Error("Interrupted")),
            { once: true },
          );
          ready();
        }),
    };
    const shutdown = new AbortController();
    const worker = new Worker(
      store,
      engine,
      { resolve: async () => "/fixture" },
      {
        capacity: 1,
        leaseSeconds: 30,
        heartbeatMs: 5000,
        missionTimeoutMs: mode === "explicit" ? 300000 : 0,
      },
    );
    const work = worker.once(shutdown.signal);
    await started;
    if (mode === "active") {
      t.mock.timers.tick(900000);
      assert.equal(activeSignal.aborted, false);
      assert.equal(outcomes.length, 0);
      complete("Le travail est terminé.");
      await work;
      assert.deepEqual(outcomes, [
        { status: "succeeded", result: "Le travail est terminé." },
      ]);
    } else {
      if (mode === "shutdown") shutdown.abort();
      else t.mock.timers.tick(mode === "explicit" ? 300001 : 5001);
      await work;
      assert.equal(activeSignal.aborted, true);
      if (mode === "lease") assert.deepEqual(outcomes, []);
      else
        assert.deepEqual(outcomes, [
          {
            status: mode === "cancel" ? "cancelled" : "failed",
            errorCode:
              mode === "explicit"
                ? "TIMEOUT"
                : mode === "cancel"
                  ? "CANCEL_REQUESTED"
                  : "WORKER_STOPPED",
          },
        ]);
    }
  });
