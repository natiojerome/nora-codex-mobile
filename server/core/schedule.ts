import type { Schedule, AutomationDraft } from "../contracts/automations.js";
import { DomainError } from "../contracts/mission.js";
const fail = () => {
  throw new DomainError("INVALID", "Calendrier ou action de tâche invalide.");
};
export function validateAutomation(v: AutomationDraft) {
  if (
    !v ||
    typeof v.name !== "string" ||
    !v.name.trim() ||
    v.name.length > 120 ||
    typeof v.prompt !== "string" ||
    !v.prompt.trim() ||
    v.prompt.length > 16000 ||
    !/^[a-f0-9-]{36}$/i.test(v.sessionId) ||
    typeof v.active !== "boolean" ||
    typeof v.archived !== "boolean" ||
    typeof v.notify !== "boolean"
  )
    fail();
  if (v.schedule !== null) validateSchedule(v.schedule);
  if (v.action?.kind === "script") {
    if (v.action.scriptId !== "workspace-summary") fail();
  } else if (v.action?.kind === "agent") {
    const e = v.action.engine;
    if (
      !e ||
      !["chatgpt", "openai-api", "openrouter"].includes(e.provider) ||
      !/^[A-Za-z0-9._:/-]{1,200}$/.test(e.model) ||
      !(
        e.effort === null ||
        (typeof e.effort === "string" && e.effort.length <= 30)
      )
    )
      fail();
  } else fail();
}
export function validateSchedule(s: Schedule) {
  if (
    !s ||
    ![
      "half_hourly",
      "hourly",
      "daily",
      "weekdays",
      "weekly",
      "monthly",
    ].includes(s.frequency) ||
    typeof s.timezone !== "string" ||
    s.timezone.length > 100
  )
    fail();
  try {
    new Intl.DateTimeFormat("en", { timeZone: s.timezone });
  } catch {
    fail();
  }
  if (
    ["daily", "weekdays", "weekly", "monthly"].includes(s.frequency) &&
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time ?? "")
  )
    fail();
  if (
    s.frequency === "hourly" &&
    (!Number.isInteger(s.minute) || s.minute! < 0 || s.minute! > 59)
  )
    fail();
  if (
    s.frequency === "weekly" &&
    (!Number.isInteger(s.weekday) || s.weekday! < 0 || s.weekday! > 6)
  )
    fail();
  if (
    s.frequency === "monthly" &&
    (!Number.isInteger(s.dayOfMonth) || s.dayOfMonth! < 1 || s.dayOfMonth! > 28)
  )
    fail();
}
const cache = new Map<string, Intl.DateTimeFormat>();
function parts(ms: number, zone: string) {
  let f = cache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    if (cache.size > 100) cache.clear();
    cache.set(zone, f);
  }
  const p = Object.fromEntries(
    f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]),
  );
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    n: Number(p.minute),
  };
}
function localEpoch(p: ReturnType<typeof parts>) {
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.n);
}
// Candidate offsets around the date cover DST gaps/folds and date-line changes.
// Only exact wall-time matches are accepted; a fold always chooses its first instant.
function instants(date: Date, h: number, n: number, zone: string) {
  const target = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      h,
      n,
    ),
    offsets = new Set<number>();
  for (const hours of [-36, -12, 0, 12, 36]) {
    const t = target + hours * 3600000;
    offsets.add(localEpoch(parts(t, zone)) - t);
  }
  const matches = [...offsets]
    .map((o) => target - o)
    .filter((t) => localEpoch(parts(t, zone)) === target)
    .sort((a, b) => a - b);
  return matches[0];
}
export function nextOccurrence(s: Schedule, after: Date): string {
  validateSchedule(s);
  if (!Number.isFinite(after.getTime())) fail();
  const local = parts(after.getTime(), s.timezone),
    day = new Date(Date.UTC(local.y, local.m - 1, local.d));
  for (let d = 0; d < 370; d++, day.setUTCDate(day.getUTCDate() + 1)) {
    if (
      (s.frequency === "weekdays" && [0, 6].includes(day.getUTCDay())) ||
      (s.frequency === "weekly" && day.getUTCDay() !== s.weekday) ||
      (s.frequency === "monthly" && day.getUTCDate() !== s.dayOfMonth)
    )
      continue;
    const times: number[][] = [];
    if (s.frequency === "hourly" || s.frequency === "half_hourly") {
      for (let h = 0; h < 24; h++)
        for (const n of s.frequency === "half_hourly" ? [0, 30] : [s.minute!])
          times.push([h, n]);
    } else {
      times.push(s.time!.split(":").map(Number));
    }
    for (const [h, n] of times) {
      const t = instants(day, h!, n!, s.timezone);
      if (t !== undefined && t > after.getTime())
        return new Date(t).toISOString();
    }
  }
  throw new DomainError("INVALID", "Aucune échéance calculable.");
}
