async (page) => {
  const origin = new URL(page.url()).origin,
    f = await (await page.request.get(origin + "/qa/state")).json(),
    errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/favicon.ico", (r) => r.fulfill({ status: 204 }));
  await page.route("**/ui/execution", (r) =>
    r.fulfill({
      json: {
        defaultPolicy: "read-only",
        availablePolicies: ["read-only", "workspace-write", "yolo"],
      },
    }),
  );
  const assert = (v, m) => {
    if (!v) throw Error(m);
  };
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/conversations/" + f.session + "/reglages");
    await page
      .getByRole("button", { name: /(?:Archiver|Désarchiver) la conversation/ })
      .waitFor();
    if (
      await page
        .getByRole("button", {
          name: "Désarchiver la conversation",
          exact: true,
        })
        .count()
    )
      await page
        .getByRole("button", {
          name: "Désarchiver la conversation",
          exact: true,
        })
        .click();
    await page
      .getByRole("button", { name: "Archiver la conversation", exact: true })
      .waitFor();
    await page.locator("#settings").ariaSnapshot();
    await page
      .getByRole("button", { name: "Archiver la conversation", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Désarchiver la conversation", exact: true })
      .waitFor();
    assert(
      page.url().includes(f.session + "/reglages"),
      "Archive must retain context",
    );
    await page.screenshot({
      path: "output/playwright/labels/archived-" + width + ".png",
    });
    await page.reload();
    await page
      .getByRole("button", { name: "Désarchiver la conversation", exact: true })
      .waitFor();
    await page.locator("#settings").ariaSnapshot();
    await page
      .getByRole("button", { name: "Désarchiver la conversation", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Archiver la conversation", exact: true })
      .waitFor();
    await page.goto(origin + "/conversations?archives=true");
    await page
      .getByRole("button", { name: "Désarchiver", exact: true })
      .waitFor();
    assert(
      (await page
        .getByRole("button", { name: "Archives", exact: true })
        .getAttribute("aria-pressed")) === "true",
      "Archives deep link",
    );
    await page.reload();
    await page
      .getByRole("button", { name: "Désarchiver", exact: true })
      .waitFor();
    assert(
      (await page.locator(".conversation-list-item").allTextContents()).some(
        (t) => t.includes("Conversation ancienne"),
      ),
      "Old archive visible",
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Page overflow",
    );
    await page.screenshot({
      path: "output/playwright/labels/archives-" + width + ".png",
    });
    await page.locator("main").ariaSnapshot();
    await page
      .getByRole("button", { name: "Désarchiver", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Aucune conversation archivée",
        exact: true,
      })
      .waitFor();
    await page.goto(origin + "/conversations/" + f.old + "/reglages");
    await page
      .getByRole("button", { name: "Archiver la conversation", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Archiver la conversation", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Désarchiver la conversation", exact: true })
      .waitFor();
    checks.push({
      width,
      settingsToggle: true,
      reload: true,
      archiveListUndo: true,
      noOverflow: true,
    });
  }
  await page.goto(origin + "/conversations/" + f.session + "/reglages");
  await page
    .getByRole("button", { name: "Archiver la conversation", exact: true })
    .waitFor();
  await page.request.get(origin + "/qa/fail");
  await page
    .getByRole("button", { name: "Archiver la conversation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archiver la conversation", exact: true })
    .waitFor();
  assert(
    !(
      await (await page.request.get(origin + "/qa/state")).json()
    ).archived.includes(f.session),
    "Failed archive must not succeed",
  );
  await page
    .getByRole("button", { name: "Archiver la conversation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Désarchiver la conversation", exact: true })
    .waitFor();
  const result = await (await page.request.get(origin + "/qa/state")).json();
  assert(
    result.writes.every((w) => w.path === "/ui/preferences/operations"),
    "Archive must not delete or send messages",
  );
  assert(!errors.length, errors.join(";"));
  return {
    passed: true,
    fixtureOnly: true,
    modelCalls: 0,
    checks,
    networkFailureAndRetry: true,
    noConversationOrMessageMutation: true,
    errors,
  };
};
