import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { UfwAdminDriver } from "@nora/firewall/administration";
import { AdminFailure, type Command } from "@nora/admin-core";
const id = randomUUID(),
  other = randomUUID(),
  rule = {
    id,
    port: 19081,
    protocol: "tcp" as const,
    decision: "deny" as const,
    source: "any",
    activeCopies: 2,
  };
const isDenied = (e: unknown) =>
  e instanceof AdminFailure && e.code === "DENIED";
test("UFW refuses adoption of unmanaged ports/ranges and collisions with another managed UUID", async () => {
  const d = new UfwAdminDriver({ protectedPorts: [22], ipv6: true });
  const change = {
    action: "upsert",
    id,
    port: 19081,
    protocol: "tcp",
    decision: "allow",
    source: "any",
  };
  for (const unmanaged of [
    ["ufw allow 19081/tcp"],
    ["ufw allow in proto tcp from any to any port 19081 comment 'existing'"],
    ["ufw allow 19080:19090/tcp"],
    ["ufw deny 19080,19081/tcp"],
  ])
    await assert.rejects(
      () => d.target({ active: true, unmanaged, rules: [] }, change),
      isDenied,
    );
  await assert.rejects(
    () =>
      d.target(
        { active: true, unmanaged: [], rules: [{ ...rule, id: other }] },
        change,
      ),
    isDenied,
  );
  const p = await d.target(
    { active: true, unmanaged: ["ufw allow 22/tcp"], rules: [] },
    { ...change, source: "192.0.2.9" },
  );
  assert.equal(p.rules[0]?.source, "192.0.2.9/32");
});
test("UFW preserves a previous restriction until a different tuple exists; action-only changes happen in place", async () => {
  const calls: string[][] = [];
  const run: Command = async (_program, args) => {
    calls.push([...args]);
    if (args[0] === "status")
      return `Status: active\n[ 1] 19081/tcp DENY IN Anywhere # nora-admin:${id}\n[ 2] 19081/tcp (v6) DENY IN Anywhere (v6) # nora-admin:${id}\n`;
    if (args[0] === "show")
      return `ufw deny 19081/tcp comment 'nora-admin:${id}'`;
    return "done";
  };
  const d = new UfwAdminDriver({ protectedPorts: [22], ipv6: true }, run);
  const before = await d.read();
  calls.length = 0;
  await d.write(before, { ...before, rules: [{ ...rule, port: 19082 }] });
  const writes = calls.filter((a) => !["status", "show"].includes(a[0]!));
  assert.equal(writes.length, 2);
  assert.equal(writes[0]?.[0], "deny");
  assert.equal(writes[1]?.[1], "delete");
  calls.length = 0;
  await d.write(before, { ...before, rules: [{ ...rule, decision: "allow" }] });
  const updates = calls.filter((a) => !["status", "show"].includes(a[0]!));
  assert.equal(updates.length, 1);
  assert.equal(updates[0]?.[0], "allow");
});
