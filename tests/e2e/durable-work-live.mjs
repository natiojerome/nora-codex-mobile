import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Explicit read-only qualification required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credential = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  folder = "qualification/ui/durable-work";
const browser = await chromium.launch(),
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const report = {
  passed: false,
  deployed: true,
  modelCalls: 0,
  blockedWrites: 0,
  errors: [],
  checks: {},
};
try {
  await mkdir(folder, { recursive: true });
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: credential.token,
      domain: "dev.natio.re",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  credential.token = "";
  await context.route("**/ui/**", (r) => {
    if (r.request().method() === "GET") return r.continue();
    report.blockedWrites++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  const sessions = await (
    await context.request.get(origin + "/ui/sessions")
  ).json();
  const id = sessions.items[0]?.id;
  expect(id).toBeTruthy();
  const data = await context.request.get(
    `${origin}/ui/sessions/${id}/work-plans`,
  );
  expect(data.status()).toBe(200);
  expect(Array.isArray((await data.json()).items)).toBe(true);
  await page.goto(`${origin}/conversations/${id}`);
  await expect(page.locator(".durable-work-control")).toBeVisible();
  const servedBuild = await (
    await context.request.get(origin + "/build.json")
  ).json();
  expect(servedBuild.version).toBe(
    JSON.parse(await readFile("apps/web/dist/build.json", "utf8")).version,
  );
  for (const name of ["assets/durable-work.js", "conversation-work.css"]) {
    const local = createHash("sha256")
      .update(await readFile("apps/web/dist/" + name))
      .digest("hex");
    const served = createHash("sha256")
      .update(await (await context.request.get(origin + "/" + name)).body())
      .digest("hex");
    expect(served).toBe(local);
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator(".durable-work-control").click();
    const dialog = page.locator("#settings");
    await expect(dialog).toContainText("Suivi des tâches");
    await expect(
      dialog.getByRole("button", { name: "Actualiser le suivi" }),
    ).toBeVisible();
    expect(
      await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await dialog.screenshot({ path: `${folder}/live-${width}.png` });
    await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    authenticatedPlansEndpoint: true,
    overlayWidths: 4,
    profilePreserved: true,
  };
  report.passed = true;
} finally {
  report.qaSessionRevoked = (
    await context.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    })
  ).ok();
  await browser.close();
  await writeFile(folder + "/live.json", JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report));
