import { request } from "node:http";
import { writeFile } from "node:fs/promises";
import { execFileSync, spawnSync } from "node:child_process";
if (process.getuid?.() !== 0) throw Error("Root required");
const socketPath = "/run/nora-engine-setup/control.sock";
function call(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      { socketPath, path, headers, timeout: 25000 },
      (res) => {
        let raw = "";
        res.on("data", (p) => {
          raw += p;
          if (raw.length > 2 * 1024 * 1024) req.destroy();
        });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            reject(Error("Invalid response"));
          }
        });
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy(Error("Timeout")));
    req.end();
  });
}
const state = await call("/status");
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  modelCalls: 0,
  accountWrites: 0,
  configurationWrites: 0,
  version: state.body.version,
  setupRequired: state.body.required,
  providers: state.body.providers.map((p) => ({
    id: p.id,
    configured: p.configured,
    connected: p.connected,
  })),
  checks: {
    brokerAvailable: state.status === 200 && state.body.available === true,
  },
};
report.checks.originRejected =
  (await call("/status", { origin: "https://dev.natio.re" })).status === 403;
const router = state.body.providers.find((p) => p.id === "openrouter");
if (router?.configured) {
  const models = await call("/models?provider=openrouter");
  report.checks.providerMetadataReadable =
    models.status === 200 &&
    Array.isArray(models.body) &&
    models.body.length > 0;
  report.catalogCount = Array.isArray(models.body) ? models.body.length : 0;
}
const denied = spawnSync(
  "/usr/local/bin/node",
  [
    "--input-type=module",
    "-e",
    `import{request}from"node:http";const r=request({socketPath:${JSON.stringify(socketPath)},path:"/status"},()=>{process.exitCode=1});r.on("error",e=>{process.exitCode=e.code==="EACCES"?0:2});r.end();`,
  ],
  { uid: 65534, gid: 65534, timeout: 5000, stdio: "ignore" },
);
report.checks.unrelatedUserDenied = denied.status === 0;
for (const service of [
  "nora-api",
  "nora-web",
  "nora-worker",
  "nora-engine-setup",
]) {
  try {
    execFileSync("systemctl", ["is-active", "--quiet", service]);
    report.checks[service] = true;
  } catch {
    report.checks[service] = false;
  }
}
report.passed = Object.values(report.checks).every(Boolean);
await writeFile(
  "qualification/native/engine-setup.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
if (!report.passed) process.exitCode = 1;
