// Real HTTPS, synthetic empty fil only. Never submits a model mission.
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
let raw = "";
for await (const part of process.stdin) raw += part;
const input = JSON.parse(raw);
raw = "";
const { id, title } = input.fixture,
  phase = input.phase;
if (
  !/^[a-f0-9-]{36}$/.test(id) ||
  title !== "QA publication Nora " + id ||
  !["prepare", "verify"].includes(phase)
)
  throw Error("Bound synthetic fixture required");
const origin = "https://dev.natio.re",
  base = "/ui/sessions/" + id,
  folder = "qualification/ui/shared-publication";
const report = {
  at: new Date().toISOString(),
  phase,
  passed: false,
  modelCalls: 0,
  blockedWrites: 0,
  fixture: { id, title },
  checks: {},
  errors: [],
};
const browser = await chromium.launch({ headless: true }),
  context = await browser.newContext({ viewport: { width: 320, height: 568 } });
let created = false;
const allowed = (method, path) =>
  method === "GET" ||
  (path === "/ui/logout" && method === "POST") ||
  (phase === "prepare" &&
    ((path === base && ["PUT", "PATCH"].includes(method)) ||
      (path === base + "/shared" && method === "POST")));
async function api(method, path, body) {
  if (!allowed(method, path)) throw Error("QA write outside fixture denied");
  return context.request.fetch(origin + path, {
    method,
    headers: { Origin: origin },
    ...(body ? { data: body } : {}),
  });
}
try {
  await mkdir(folder, { recursive: true });
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: input.token,
      domain: "dev.natio.re",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  input.token = "";
  await context.route("**/ui/**", (r) => {
    const req = r.request();
    if (!allowed(req.method(), new URL(req.url()).pathname)) {
      report.blockedWrites++;
      return r.abort();
    }
    return r.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  if (phase === "prepare") {
    expect((await api("GET", base)).status()).toBe(404);
    expect((await api("PUT", base, { workspace: "demo" })).ok()).toBe(true);
    created = true;
    expect((await api("PATCH", base, { title })).ok()).toBe(true);
    await page.goto(origin + "/conversations/" + id + "/options", {
      waitUntil: "networkidle",
    });
    await page
      .getByRole("button", { name: "Copie partagée", exact: true })
      .click();
    await expect(page.locator("#settings")).toHaveAttribute(
      "data-overlay",
      "shared-publication",
    );
    await expect(
      page.getByText("Ce fil est local", { exact: true }),
    ).toBeVisible();
    await page.locator('#shared-publication-form [name="consent"]').check();
    await page
      .getByRole("button", { name: "Activer la copie partagée", exact: true })
      .click();
    let status;
    await expect
      .poll(
        async () => {
          const res = await api("GET", base + "/shared");
          expect(res.ok()).toBe(true);
          status = await res.json();
          return !!status.remoteId;
        },
        { timeout: 45000 },
      )
      .toBe(true);
    expect(status.authorized).toBe(true);
    expect(status.published).toBe(0);
    expect(status.error).toBeNull();
    report.fixture.remoteId = status.remoteId;
    report.checks.deployedWorkerCreatedRemoteCopy = true;
    await page
      .getByRole("button", { name: "Mettre en pause", exact: true })
      .click();
    await expect(page.getByText("En pause", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Reprendre la publication",
        exact: true,
      }),
    ).toBeVisible({ timeout: 1000 });

    await page.reload({ waitUntil: "networkidle" });
    await page
      .getByRole("button", { name: "Copie partagée", exact: true })
      .click();
    await expect(page.getByText("En pause", { exact: true })).toBeVisible();
    await page.locator('#shared-publication-form [name="consent"]').check();
    await page
      .getByRole("button", { name: "Reprendre la publication", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Mettre en pause", exact: true })
      .click();
    await expect(page.getByText("En pause", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Reprendre la publication",
        exact: true,
      }),
    ).toBeVisible({ timeout: 1000 });
    const after = await (await api("GET", base + "/shared")).json();
    expect(after.remoteId).toBe(status.remoteId);
    expect(after.enabled).toBe(false);
    expect(after.published).toBe(0);
    report.checks.reloadPauseResumeKeepsSameRemoteId = true;
    await page
      .locator("#settings")
      .screenshot({ path: folder + "/live-authorized-paused-320.png" });
  } else {
    const remoteId = input.fixture.remoteId;
    if (!/^[a-f0-9-]{36}$/.test(remoteId))
      throw Error("Remote fixture required");
    await page.goto(origin + "/conversations?partage=" + remoteId, {
      waitUntil: "networkidle",
    });
    await expect(page.locator(".data-history-message")).toHaveCount(
      input.expectedMessages,
    );
    await expect(
      page
        .locator(".data-history-message")
        .filter({ hasText: "QA réponse 1 · " + id }),
    ).toHaveCount(1);
    await expect(
      page
        .locator(".data-history-message")
        .filter({ hasText: "QA réponse 2 · " + id }),
    ).toHaveCount(1);
    await page
      .locator(".data-history-message")
      .first()
      .screenshot({ path: folder + "/live-shared-message-320.png" });
    report.checks.realSharedMessagesReadableInUi = true;
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} finally {
  if (phase === "prepare" && created) {
    const paused = await api("POST", base + "/shared", {
      enabled: false,
      consent: false,
    });
    report.fixturePaused = paused.ok();
  }
  const revoked = await api("POST", "/ui/logout");
  report.qaSessionRevoked = revoked.ok();
  await context.close();
  await browser.close();
  await writeFile(
    folder + "/live-" + phase + ".json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
