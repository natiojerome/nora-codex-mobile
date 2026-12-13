import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { stat } from "node:fs/promises";
export async function reviewScenarios({
  page,
  origin,
  mission,
  sessionId,
  folder,
}) {
  const requests = [],
    scripts = new Set();
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname;
    if (p.startsWith("/ui/")) requests.push(p);
    if (p.endsWith(".js")) scripts.add(p);
  });
  let revision = "1";
  await page.route("**/ui/revision/*", (r) =>
    r.fulfill({ json: { revision } }),
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/conversations/" + sessionId);
  await expect(page.locator(".durable-work-control")).toBeVisible();
  await page.waitForTimeout(1000);
  requests.length = 0;
  await page.waitForTimeout(12000);
  const reads = requests.slice();
  expect(reads.length).toBeLessThanOrEqual(6);
  expect(reads.length).toBeGreaterThanOrEqual(5);
  const bytes = (
    await Promise.all(
      [...scripts].map(async (p) => (await stat("apps/web/dist" + p)).size),
    )
  ).reduce((a, b) => a + b, 0);
  expect(bytes).toBeLessThan(651733);
  const started = Date.now();
  revision = "2";
  mission.status = "succeeded";
  mission.version++;
  mission.result =
    "Résultat confirmé sur le projet. Le dossier est disponible.";
  await expect(page.locator("article.nora").last()).toContainText(
    "Résultat confirmé",
    { timeout: 5500 },
  );
  const latency = Date.now() - started;
  const sizes = [];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 500 : 900 });
    await page.locator("#prompt").fill("Mon brouillon reste ici");
    await expect(page.locator("#prompt")).toHaveValue(
      "Mon brouillon reste ici",
    );
    await page.waitForTimeout(160);
    const geo = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      space: Math.round(
        document.querySelector(".footer").getBoundingClientRect().top -
          document.querySelector(".app-head").getBoundingClientRect().bottom,
      ),
    }));
    expect(geo.overflow).toBeLessThanOrEqual(1);
    sizes.push({ width, ...geo });
    await page.screenshot({ path: folder + "/review-" + width + ".png" });
  }
  const data = Array.from({ length: 6 }, (_, i) => ({
    ...mission,
    id: randomUUID(),
    prompt: "Demande " + (6 - i),
    createdAt: new Date(1800000000000 - i * 1000).toISOString(),
  }));
  await page.route("**/ui/missions*", (r) => {
    const params = new URL(r.request().url()).searchParams;
    const k = data.findIndex((m) => m.id === params.get("after")) + 1;
    return r.fulfill({
      json: {
        items: data.slice(k, k + 2),
        nextAfter: k < 4 ? data[k + 1].id : null,
      },
    });
  });
  await page.goto(origin + "/runs");
  const rows = page.locator(".mission-entry strong");
  const next = page.locator("[data-action=load-more]");
  await expect(rows).toHaveCount(2);
  await next.click();
  await expect(rows).toHaveCount(4);
  await page.reload({ waitUntil: "domcontentloaded" });
  await next.click();
  await expect(rows).toHaveCount(4);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.waitForTimeout(700);
  await next.click();
  await expect(rows).toHaveText(data.map((m) => m.prompt));
  const sample = {
    sessionId,
    title: "Projet de qualification",
    ref: data[0].id,
    at: mission.createdAt,
    project: "Suivi",
    archived: false,
    status: "needs_reconciliation",
    attention: true,
    prompt: "Un contrôle ancien",
    answer: "",
  };
  await page.route("**/ui/lookup", (r) => {
    const body = r.request().postDataJSON();
    if (body.mode === "search") expect(body.q).toBe("contrôle");
    return r.fulfill({
      json: { pending: 1, busy: 0, next: null, items: [sample] },
    });
  });
  await page.goto(origin + "/");
  await expect(page.locator(".review-card")).toContainText(
    "Un contrôle ancien",
  );
  await page
    .getByRole("link", { name: "Rechercher", exact: true })
    .first()
    .click();
  await page.locator("#overview-search [name=q]").fill("contrôle");
  await page.locator("#overview-search button.primary").click();
  await expect(page.locator(".review-line")).toHaveCount(1);
  await page.locator(".review-line").click();
  await expect(
    page.locator("article[data-mission='" + sample.ref + "']").first(),
  ).toBeVisible();
  await page.goBack();
  await expect(page.locator("#overview-search [name=q]")).toHaveValue(
    "contrôle",
  );
  const alerts = Array.from({ length: 51 }, (_, i) => ({
    id: randomUUID(),
    seq: String(51 - i),
    kind: "attention",
    sessionId,
    missionId: mission.id,
    title: i === 50 ? "Alerte ancienne" : "Alerte récente",
    createdAt: mission.createdAt,
    readAt: i === 50 ? null : mission.createdAt,
  }));
  let filtered = 0;
  await page.route("**/ui/notifications*", (r) => {
    const unread =
      new URL(r.request().url()).searchParams.get("unread") === "true";
    if (unread) filtered++;
    return r.fulfill({
      json: {
        items: unread ? alerts.slice(-1) : alerts.slice(0, 50),
        next: unread ? null : "2",
        unread: 1,
        through: "51",
      },
    });
  });
  await page.goto(origin + "/notifications");
  await page.locator("[data-action=notification-unread]").click();
  await expect(page.locator(".notification-row")).toHaveCount(1);
  await expect(page.locator(".notification-row")).toContainText(
    "Alerte ancienne",
  );
  await expect
    .poll(() => filtered, { timeout: 35000, intervals: [1000] })
    .toBeGreaterThanOrEqual(3);
  await expect(page.locator(".notification-row")).toHaveCount(1);
  const results = {
    reads,
    scripts: [...scripts],
    bytes,
    latency,
    sizes,
    filtered,
    activity: 6,
  };
  console.log(JSON.stringify(results));
  return results;
}
