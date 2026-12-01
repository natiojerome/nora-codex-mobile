import test from "node:test";
import assert from "node:assert/strict";
import { nextOccurrence, validateSchedule } from "../server/core/schedule.js";
import { executeAutomationScript } from "../server/modules/automation-scripts/workspace-summary.js";
import { mkdtemp, writeFile, mkdir, symlink, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
test("Calendar: explicit fields, DST gap skipped, fold once, monthly and fractional zones", () => {
  const next = (
    schedule: Parameters<typeof nextOccurrence>[0],
    after: string,
  ) => nextOccurrence(schedule, new Date(after));
  assert.throws(
    () => validateSchedule({ frequency: "daily", timezone: "Europe/Paris" }),
    { code: "INVALID" },
  );
  assert.throws(
    () =>
      validateSchedule({
        frequency: "monthly",
        timezone: "UTC",
        time: "12:00",
        dayOfMonth: 31,
      }),
    { code: "INVALID" },
  );
  assert.throws(
    () =>
      validateSchedule({
        frequency: "daily",
        timezone: "Somewhere/Unknown",
        time: "12:00",
      }),
    { code: "INVALID" },
  );
  const daily = {
    frequency: "daily" as const,
    timezone: "Europe/Paris",
    time: "02:30",
  };
  assert.equal(next(daily, "2026-03-28T02:00:00Z"), "2026-03-30T00:30:00.000Z");
  assert.equal(next(daily, "2026-10-24T03:00:00Z"), "2026-10-25T00:30:00.000Z");
  assert.equal(next(daily, "2026-10-25T00:30:00Z"), "2026-10-26T01:30:00.000Z");
  assert.equal(
    next(
      { frequency: "hourly", timezone: "Asia/Kathmandu", minute: 10 },
      "2026-12-01T10:00:00Z",
    ),
    "2026-12-01T10:25:00.000Z",
  );
  assert.equal(
    next(
      { frequency: "monthly", timezone: "UTC", time: "08:00", dayOfMonth: 28 },
      "2026-02-28T08:00:00Z",
    ),
    "2026-03-28T08:00:00.000Z",
  );
  assert.equal(
    next(
      { frequency: "weekdays", timezone: "UTC", time: "08:00" },
      "2026-12-04T08:00:00Z",
    ),
    "2026-12-07T08:00:00.000Z",
  );
  assert.equal(
    next(
      { frequency: "weekly", timezone: "UTC", time: "08:00", weekday: 0 },
      "2026-12-01T08:00:00Z",
    ),
    "2026-12-06T08:00:00.000Z",
  );
  assert.equal(
    next({ frequency: "half_hourly", timezone: "UTC" }, "2026-12-01T08:30:00Z"),
    "2026-12-01T09:00:00.000Z",
  );
});
test("Authorized script: bounded directory counters only, links not followed and cancellation honored", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-script-"));
  try {
    await writeFile(path.join(folder, "private.txt"), "NEVER_READ_THIS");
    await mkdir(path.join(folder, "child"));
    await symlink("/etc", path.join(folder, "link"));
    const events: string[] = [];
    let summary: Record<string, unknown> = {};
    const input = {
      mission: { scriptId: "workspace-summary", policy: "read-only" },
      directory: folder,
      signal: new AbortController().signal,
      onEvent: async (kind: string, data: Record<string, unknown>) => {
        events.push(kind);
        summary = data;
      },
    } as Parameters<typeof executeAutomationScript>[0];
    const result = await executeAutomationScript(input),
      r = summary;
    assert.equal(r.files, 1);
    assert.equal(r.folders, 1);
    assert.equal(r.links, 1);
    assert.equal(r.scanned, 3);
    assert(!result.includes("private.txt") && !result.includes("NEVER_READ"));
    assert.deepEqual(events, ["script.completed"]);
    await assert.rejects(
      executeAutomationScript({ ...input, signal: AbortSignal.abort() }),
    );
    await assert.rejects(
      executeAutomationScript({
        ...input,
        mission: { ...input.mission, policy: "yolo" },
      }),
      { code: "UNSUPPORTED" },
    );
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("Monthly DST gap advances to the following month without stalling the clock", () => {
  assert.equal(
    nextOccurrence(
      {
        frequency: "monthly",
        timezone: "Europe/Paris",
        time: "02:30",
        dayOfMonth: 28,
      },
      new Date("2027-02-28T02:00:00Z"),
    ),
    "2027-04-28T00:30:00.000Z",
  );
});
