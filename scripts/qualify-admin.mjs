// Explicit, read-only native checks. Does not activate UFW, reload Caddy or change host configuration.
import { observer as firewall } from "@nora/firewall/observer";
import { observer as proxy } from "@nora/reverse-proxy/observer";
import { plan } from "@nora/reverse-proxy/plans";
import { command } from "@nora/admin-core";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
if (!process.argv.includes("--read-host-state")) {
  throw Error(
    "Explicit --read-host-state required. Needs permission to read UFW and the Caddyfile.",
  );
}
const fw = await firewall().snapshot();
const rp = await proxy().snapshot();
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-caddy-preview-"));
try {
  const draft = plan(rp, {
    domain: "nora-qualification.example.org",
    upstreamPort: 8787,
  });
  const file = path.join(folder, "Caddyfile");
  await writeFile(file, draft.change.caddyfilePreview, { mode: 0o600 });
  JSON.parse(
    await command("/usr/bin/caddy", [
      "adapt",
      "--config",
      file,
      "--adapter",
      "caddyfile",
    ]),
  );
} finally {
  await rm(folder, { recursive: true, force: true });
}
const report = {
  at: new Date().toISOString(),
  passed: true,
  realUfwRead: fw.source === "ufw-cli",
  realCaddyDiskAdapt: rp.source === "caddyfile-on-disk",
  generatedCaddyPreviewAdapted: true,
  hostConfigurationModified: false,
  rawHostConfigurationIncluded: false,
  systemdRuntimeQualified: false,
  runtimeOrCertificateQualified: false,
  privilegedMutationsImplemented: false,
};
await mkdir("qualification/admin", { recursive: true });
await writeFile(
  "qualification/admin/native-read.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
