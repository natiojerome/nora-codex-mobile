// Reuses an installed PostgreSQL image; tests cannot address an existing database.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
const name = "nora-foundation-test-" + randomBytes(6).toString("hex");
const image = process.env.NORA_TEST_POSTGRES_IMAGE ?? "postgres:18.4-bookworm";
const password = randomBytes(24).toString("hex");
let created = false;
const docker = (args, options = {}) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
try {
  docker(["image", "inspect", image]);
  docker(
    [
      "run",
      "-d",
      "--name",
      name,
      "--cpus",
      "1",
      "--memory",
      "384m",
      "--memory-swap",
      "384m",
      "--tmpfs",
      "/var/lib/postgresql:rw,nosuid,nodev,size=256m",
      "-e",
      "POSTGRES_PASSWORD",
      "-e",
      "POSTGRES_DB=nora_test",
      "-p",
      "127.0.0.1::5432",
      image,
      "-c",
      "shared_buffers=32MB",
      "-c",
      "max_connections=30",
    ],
    { env: { ...process.env, POSTGRES_PASSWORD: password } },
  );
  created = true;
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      docker([
        "exec",
        name,
        "pg_isready",
        "-h",
        "127.0.0.1",
        "-U",
        "postgres",
        "-d",
        "nora_test",
      ]);
      ready = true;
      break;
    } catch {
      await delay(250);
    }
  }
  if (!ready) throw Error("Isolated test database did not start");
  const bindings = JSON.parse(
    docker(["inspect", "--format", "{{json .NetworkSettings.Ports}}", name]),
  );
  const port = bindings["5432/tcp"][0].HostPort;
  if (!process.argv.includes("--no-build"))
    execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  const postgresTestUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/nora_test`;
  const child = spawn(
    process.execPath,
    ["--test", "--test-reporter=tap", "dist/tests/postgres.test.js"],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NORA_TEST_DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:${port}/nora_test`,
      },
    },
  );
  process.exitCode = await new Promise((r) => {
    child.once("error", () => r(1));
    child.once("exit", (code) => r(code ?? 1));
  });
  if (process.exitCode === 0) {
    const updates = spawn(
      process.execPath,
      ["--test", "tests/codex-update.test.mjs"],
      {
        stdio: "inherit",
        env: { ...process.env, NORA_UPDATE_TEST_DATABASE_URL: postgresTestUrl },
      },
    );
    process.exitCode = await new Promise((resolve) =>
      updates.once("exit", (code) => resolve(code ?? 1)),
    );
  }
  if (process.exitCode === 0 && process.argv.includes("--profile-native")) {
    const native = spawn(
      process.execPath,
      ["tests/native-profile-isolation.mjs"],
      {
        stdio: "inherit",
        env: { ...process.env, NORA_TEST_DATABASE_URL: postgresTestUrl },
      },
    );
    process.exitCode = await new Promise((r) => {
      native.once("error", () => r(1));
      native.once("exit", (c) => r(c ?? 1));
    });
  }
  if (process.exitCode === 0 && process.argv.includes("--live")) {
    const live = spawn(process.execPath, ["dist/scripts/qualify-codex.js"], {
      stdio: "inherit",
      env: {
        ...process.env,
        NORA_TEST_DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:${port}/nora_test`,
      },
    });
    process.exitCode = await new Promise((r) => {
      live.once("error", () => r(1));
      live.once("exit", (c) => r(c ?? 1));
    });
  }
  if (process.exitCode === 0 && process.argv.includes("--library-restore")) {
    const child = spawn(
      process.execPath,
      ["scripts/qualify-library-restore.mjs"],
      {
        stdio: "inherit",
        env: { ...process.env, NORA_TEST_DATABASE_URL: postgresTestUrl },
      },
    );
    process.exitCode = await new Promise((r) => {
      child.once("error", () => r(1));
      child.once("exit", (c) => r(c ?? 1));
    });
  }
} catch {
  console.error(
    "PostgreSQL qualification failed; existing services were not targeted.",
  );
  process.exitCode = 1;
} finally {
  if (created) docker(["rm", "-f", name]);
}
