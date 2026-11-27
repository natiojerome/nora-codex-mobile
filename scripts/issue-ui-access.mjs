// Operator-only magic link. The ticket is one-use; its fragment is never sent in HTTP URLs.
import { randomBytes, createHash } from "node:crypto";
import { mkdir, writeFile, stat, chown, readFile } from "node:fs/promises";
import path from "node:path";
const output = process.argv[2];
if (process.getuid?.() !== 0 || !output)
  throw Error("Root and a private output path are required");
const root = "/var/lib/nora/web",
  owner = await stat(root);
await mkdir(path.join(root, "tickets"), { recursive: true, mode: 0o700 });
await chown(path.join(root, "tickets"), owner.uid, owner.gid);
const ticket = randomBytes(32).toString("hex");
const file = path.join(
  root,
  "tickets",
  createHash("sha256").update(ticket).digest("hex"),
);
await writeFile(file, JSON.stringify({ expiresAt: Date.now() + 30 * 60000 }), {
  mode: 0o600,
  flag: "wx",
});
await chown(file, owner.uid, owner.gid);
await writeFile(
  output,
  JSON.parse(await readFile("/etc/nora/installation.json", "utf8")).origin +
    "/#access=" +
    ticket,
  {
    mode: 0o600,
    flag: "wx",
  },
);
console.log("One-use link issued to the private output file.");
