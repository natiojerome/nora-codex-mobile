async (page) => {
  const report = { passed: true, illustrative: true, geometry: [] };
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : width === 390 ? 844 : 900 });
    for (const view of [
      "chat",
      "resources",
      "form",
      "effort",
      "new",
      "projects",
      "models",
    ]) {
      await page.goto("http://127.0.0.1:9417/?view=" + view);
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.evaluate(() => {
        const d = document.querySelector("#sheet");
        const r = d.open ? d.getBoundingClientRect() : null;
        return {
          fits: document.documentElement.scrollWidth <= innerWidth,
          sheetFits:
            !r ||
            (r.left >= -1 &&
              r.right <= innerWidth + 1 &&
              r.top >= -1 &&
              r.bottom <= innerHeight + 1),
          horizontal:
            document.querySelector(".sheet-body")?.scrollWidth >
            document.querySelector(".sheet-body")?.clientWidth,
        };
      });
      report.geometry.push({ width, view, ...geometry });
      if (!geometry.fits || !geometry.sheetFits || geometry.horizontal)
        report.passed = false;
      if (width === 390)
        await page.screenshot({
          path: "output/playwright/onde-controls/" + view + "-390.png",
          scale: "css",
        });
      if (width === 1440 && view === "effort")
        await page.screenshot({
          path: "output/playwright/onde-controls/select-1440.png",
          scale: "css",
        });
    }
  }
  report.errors = errors;
  if (errors.length) report.passed = false;
  return report;
}
