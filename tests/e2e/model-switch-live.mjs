import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only mode required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const auth = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  session = "77e00347-be6b-4e4b-92a5-7d882a80fc09",
  mission = "1eb3948f-7dc9-4f81-8ca2-781edc89a55c",
  folder = "qualification/ui/model-switch";
const browser = await chromium.launch(),
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }),
  report = {
    passed: false,
    deployed: true,
    modelCalls: 0,
    blockedWrites: 0,
    errors: [],
    checks: {},
  };
try {
  await mkdir(folder, { recursive: true });
  await ctx.addCookies([
    {
      name: "__Host-nora-session",
      value: auth.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  auth.token = "";
  await ctx.route("**/ui/**", (r) => {
    if (r.request().method() === "GET") return r.continue();
    report.blockedWrites++;
    return r.abort();
  });
  const selection = await (
    await ctx.request.get(`${origin}/ui/sessions/${session}`)
  ).json();
  expect(selection.engine.model).toBe("meta/muse-ember-1.1:free");
  const state = await (
    await ctx.request.get(`${origin}/ui/missions/${mission}`)
  ).json();
  expect(state.status).toBe("failed");
  expect(state.errorCode).toBe("HISTORY_INCOMPATIBLE");
  const build = await (await ctx.request.get(origin + "/build.json")).json();
  expect(build.version).toBe(
    JSON.parse(await readFile("apps/web/dist/build.json", "utf8")).version,
  );
  for (const name of ["assets/mission-errors.js", "assets/components.js"])
    expect(
      createHash("sha256")
        .update(await (await ctx.request.get(origin + "/" + name)).body())
        .digest("hex"),
    ).toBe(
      createHash("sha256")
        .update(await readFile("apps/web/dist/" + name))
        .digest("hex"),
    );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(`${origin}/conversations/${session}`);
  const bubble = page.locator(`.bubble.nora[data-mission="${mission}"]`);
  await expect(bubble).toContainText("ancien état de raisonnement");
  await expect(
    bubble.getByRole("button", { name: "Reprendre", exact: true }),
  ).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await bubble.screenshot({ path: `${folder}/failure-${width}.png` });
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    selectedModelPreserved: true,
    explicitResumeAvailable: true,
    readableCause: true,
    buildVerified: true,
    widths: 4,
  };
  report.passed = true;
} finally {
  report.qaSessionRevoked = (
    await ctx.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    })
  ).ok();
  await browser.close();
  await writeFile(folder + "/live.json", JSON.stringify(report, null, 2));
}
console.log(JSON.stringify(report));
