// Validate unit templates against this machine's Node executable; never install units.
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-unit-check-"));
try {
  const files = [];
  for (const name of [
    "../ubuntu/nora-automations.service",
    "nora-firewall-observer.service",
    "nora-reverse-proxy-observer.service",
  ]) {
    const template = await readFile(path.join("deploy/systemd", name), "utf8");
    if (
      name.includes("nora-automations") &&
      (!template.includes("User=nora-api\n") ||
        !template.includes("EnvironmentFile=/etc/nora/api.env") ||
        !template.includes("CapabilityBoundingSet=\n"))
    )
      throw Error(
        "The clock must use the API identity without engine/root capabilities",
      );
    const nodePath =
      '"' +
      process.execPath.replaceAll("\\", "\\\\").replaceAll('"', '\\"') +
      '"';
    const file = path.join(folder, path.basename(name));
    await writeFile(
      file,
      template
        .replaceAll("nora-api.service", "")
        .replaceAll("docker.service", "")
        .replaceAll("/usr/local/bin/node", process.execPath)
        .replace("ExecStart=/usr/bin/node ", "ExecStart=" + nodePath + " "),
    );
    files.push(file);
  }
  await promisify(execFile)("systemd-analyze", ["verify", ...files]);
  console.log(
    "Unit templates verified with the current Node executable; no units installed.",
  );
} finally {
  await rm(folder, { recursive: true, force: true });
}
