import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, symlink, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  validateMission,
  mayAutomaticallyReplay,
} from "../server/core/policy.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { loadConfig, redactor } from "../server/app/config.js";
const input = {
  workspace: "demo",
  prompt: "Lire le fichier",
  policy: "read-only" as const,
  maxAttempts: 1,
};
test("Installation policy cannot be expanded by a mission", () => {
  assert.throws(() =>
    validateMission(
      { ...input, policy: "workspace-write" },
      { maxAttempts: 3, allowWorkspaceWrite: false },
      codexCapabilities,
    ),
  );
  assert.throws(() =>
    validateMission(
      { ...input, maxAttempts: 4 },
      { maxAttempts: 3, allowWorkspaceWrite: false },
      codexCapabilities,
    ),
  );
  assert.throws(() =>
    validateMission(
      input,
      { maxAttempts: 3, allowWorkspaceWrite: false },
      { ...codexCapabilities, policies: [] },
    ),
  );
  assert.equal(mayAutomaticallyReplay({ ...input, maxAttempts: 2 }, 1), true);
  assert.equal(
    mayAutomaticallyReplay(
      { ...input, policy: "workspace-write", maxAttempts: 2 },
      1,
    ),
    false,
  );
  assert.equal(mayAutomaticallyReplay(input, 1), false);
  assert.equal(
    mayAutomaticallyReplay({ ...input, policy: "yolo", maxAttempts: 3 }, 1),
    false,
  );
  assert.throws(() =>
    validateMission(
      { ...input, policy: "yolo" },
      { maxAttempts: 3, allowWorkspaceWrite: false },
      codexCapabilities,
    ),
  );
});
test("Workspace identifiers cannot escape through traversal or a symlink", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-workspace-test-"));
  try {
    await mkdir(path.join(folder, "workspaces"));
    await mkdir(path.join(folder, "workspaces", "demo"));
    await mkdir(path.join(folder, "outside"));
    await symlink(
      path.join(folder, "outside"),
      path.join(folder, "workspaces", "escape"),
    );
    const resolver = new LocalWorkspaces(path.join(folder, "workspaces"));
    assert.equal(
      await resolver.resolve("demo"),
      path.join(folder, "workspaces", "demo"),
    );
    await assert.rejects(() => resolver.resolve("../outside"));
    await assert.rejects(() => resolver.resolve("escape"));
    await assert.rejects(() => resolver.resolve("missing"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Configuration rejects invalid timing, identity and partial credentials", () => {
  const base = {
    NORA_DATABASE_URL: "postgresql://local:synthetic@localhost/test",
  };
  assert.equal(loadConfig(base).NORA_CAPACITY, 2);
  assert.throws(() => loadConfig({ ...base, NORA_HEARTBEAT_MS: "20000" }));
  assert.throws(() => loadConfig({ ...base, NORA_CODEX_UID: "0" }));
  assert.throws(() =>
    loadConfig({ ...base, NORA_CODEX_PROVIDER_ENV: "NORA_PROVIDER_KEY" }),
  );
  assert.throws(() => loadConfig({ ...base, NORA_MAX_ATTEMPTS: "-1" }));
  assert.equal(
    redactor(["synthetic-private-value"])(
      "Bearer arbitrary synthetic-private-value",
    ),
    "Bearer [REDACTED] [REDACTED]",
  );
});
