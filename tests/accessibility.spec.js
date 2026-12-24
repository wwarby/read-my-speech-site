const AxeBuilder = require("@axe-core/playwright").default;
const { test, expect, PAGES } = require("./site");

for (const colorScheme of ["light", "dark"]) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: "reduce" });
    for (const path of [...PAGES, "/ar/", "/ar/support/", "/ja/"]) {
      test(`${path} has no accessibility faults`, async ({ page, context }) => {
        const code = path.split("/")[1];
        if (code === "ar" || code === "ja") await context.addInitScript((c) => { try { localStorage.setItem("lang", c); } catch {} }, code);
        await page.goto(path);
        for (const details of await page.locator("details").all()) await details.evaluate((el) => (el.open = true));
        // The acted-out screen dims words on purpose and is hidden from screen readers.
        const { violations } = await new AxeBuilder({ page }).exclude(".stage").analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  });
}
