// First visits go to the reader's language; a choice from the menu is remembered and wins.
const { test, expect } = require("./site");

const CASES = [
  [["en-GB"], "/"], [["en-US", "fr-FR"], "/"], [["cy", "de-DE"], "/de/"], [["fr-FR"], "/fr/"], [["fr-CA"], "/fr-ca/"],
  [["es-ES"], "/es/"], [["es-MX"], "/es-419/"], [["pt-BR"], "/pt-br/"], [["pt-PT"], "/pt-pt/"], [["zh-CN"], "/zh-hans/"],
  [["zh-Hans-CN"], "/zh-hans/"], [["zh-TW"], "/zh-hant/"], [["zh-Hant-TW"], "/zh-hant/"], [["zh-HK"], "/zh-hk/"],
  [["zh-Hant-HK"], "/zh-hk/"], [["zh-Hant-MO"], "/zh-hk/"], [["yue-HK"], "/zh-hk/"], [["no"], "/nb/"], [["nn-NO"], "/nb/"],
  [["iw-IL"], "/he/"], [["in-ID"], "/id/"], [["ar-EG"], "/ar/"], [["ja-JP"], "/ja/"], [["cy-GB"], "/"],
];
const prefer = (context, tags) => context.addInitScript((list) => {
  Object.defineProperty(navigator, "languages", { get: () => list });
  Object.defineProperty(navigator, "language", { get: () => list[0] });
}, tags);

for (const [tags, expected] of CASES) {
  test(`a browser set to ${tags.join(", ")} lands on ${expected}`, async ({ page, context }) => {
    await prefer(context, tags);
    await page.goto("/");
    await expect.poll(() => new URL(page.url()).pathname).toBe(expected);
  });
}

test("the redirect keeps the page, the query and the anchor", async ({ page, context }) => {
  await prefer(context, ["de-DE"]);
  await page.goto("/support/?ref=store#contact-form");
  await expect(page).toHaveURL(/\/de\/support\/\?ref=store#contact-form$/);
});

test("a link to another language stays put when nothing was chosen", async ({ page, context }) => {
  await prefer(context, ["de-DE"]);
  await page.goto("/fr/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr-FR");
  expect(new URL(page.url()).pathname).toBe("/fr/");
});

test("choosing from the menu goes there and is remembered", async ({ page }) => {
  await page.goto("/privacy/");
  await page.locator("[data-lang-menu]").selectOption("/ja/privacy/");
  await expect(page).toHaveURL(/\/ja\/privacy\/$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/ja\/$/);
  await page.locator("[data-lang-menu]").selectOption("/");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
});

test("coming back shows the language of the page, not the last one picked", async ({ page }) => {
  await page.goto("/terms/");
  await page.locator("[data-lang-menu]").selectOption("/de/terms/");
  await expect(page).toHaveURL(/\/de\/terms\/$/);
  await page.evaluate(() => localStorage.removeItem("lang"));
  await page.goBack();
  await expect(page.locator("[data-lang-menu]")).toHaveValue("/terms/");
});

test("blocked storage leaves the page working", async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await page.goto("/");
  await page.locator("[data-lang-menu]").selectOption("/fr/");
  await expect(page).toHaveURL(/\/fr\/$/);
});

test.describe("crawlers", () => {
  test.use({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", locale: "de-DE" });
  test("are never redirected", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("load");
    expect(new URL(page.url()).pathname).toBe("/");
  });
});
