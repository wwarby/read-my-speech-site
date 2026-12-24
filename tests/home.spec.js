// The acted-out speaking screen and the rest of what moves or opens on the home page.
const { test, expect, languages } = require("./site");

const stage = (page, role) => page.locator(`[data-stage="${role}"]`);
const litIndex = (locator) => locator.evaluate((el) => [...el.querySelectorAll(".w")].findIndex((w) => w.classList.contains("is-now")));
async function show(page, role) {
  await stage(page, role).scrollIntoViewIfNeeded();
  await expect(stage(page, role).locator(".w.is-now")).toHaveCount(1);
}

test("the first screen reads along by itself", async ({ page }) => {
  await page.goto("/");
  await show(page, "hero");
  const first = await litIndex(stage(page, "hero"));
  await expect.poll(() => litIndex(stage(page, "hero")), { timeout: 10_000 }).toBeGreaterThan(first);
});

test("each moment says what the app is doing", async ({ page }) => {
  await page.goto("/");
  await show(page, "follow");
  const status = stage(page, "follow").locator("[data-status]"), demo = JSON.parse(await page.locator("#demo").textContent());
  for (const [moment, text] of [["pause", demo.waiting], ["adlib", demo.off], ["noise", demo.pace], ["read", demo.listening]]) {
    await page.locator(`[data-moment="${moment}"]`).click();
    await expect(status).toHaveText(text);
    await expect(page.locator('[data-moment][aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator(`[data-moment="${moment}"]`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-caption]")).toHaveText(await page.locator(`[data-moment="${moment}"] span`).textContent());
    if (moment === "adlib") await expect(stage(page, "follow").locator("[data-bubble]")).toHaveText(demo.adlib, { timeout: 15_000 });
    else await expect(stage(page, "follow").locator("[data-bubble]")).toBeEmpty();
    if (moment === "pause") {
      const held = await litIndex(stage(page, "follow"));
      await page.waitForTimeout(1500);
      expect(await litIndex(stage(page, "follow"))).toBe(held);
    }
  }
});

test("a held moment stays held after scrolling away and back", async ({ page }) => {
  await page.goto("/");
  await show(page, "follow");
  await page.locator('[data-moment="pause"]').click();
  const held = await litIndex(stage(page, "follow"));
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  await show(page, "follow");
  await page.waitForTimeout(1500);
  expect(await litIndex(stage(page, "follow"))).toBe(held);
});

test("every layout draws, and the size slider changes the words", async ({ page }) => {
  await page.goto("/");
  await show(page, "layouts");
  const screen = stage(page, "layouts");
  for (const layout of ["thought", "cards", "page", "phrases"]) {
    await page.locator(`[data-layout-choice="${layout}"]`).click();
    await expect(screen).toHaveAttribute("data-layout", layout);
    await screen.scrollIntoViewIfNeeded(); // on a phone the choices sit above the preview
    await expect(screen.locator(".w.is-now")).toBeInViewport();
    await expect(screen.locator("[data-count]")).toHaveText(layout === "cards" ? /^\d+ \/ \d+$/ : "");
  }
  const size = () => screen.locator(".stage__scroll").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await size();
  await page.locator("[data-size]").fill("135");
  expect(await size()).toBeCloseTo(before * 1.35, 0);
});

test("unspaced languages light one word at a time, not one line", async ({ page }) => {
  for (const language of languages.filter((l) => ["ja", "th", "zh-Hans"].includes(l.code))) {
    await page.goto(`${language.base}/`);
    await show(page, "hero");
    const words = await stage(page, "hero").locator(".w").count(), lines = await stage(page, "hero").locator(".line").count();
    expect(words, language.code).toBeGreaterThan(lines * 2);
  }
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the off-script words appear at once", async ({ page }) => {
    await page.goto("/");
    await show(page, "follow");
    await page.locator('[data-moment="adlib"]').click();
    const demo = JSON.parse(await page.locator("#demo").textContent());
    await expect(stage(page, "follow").locator("[data-bubble]")).toHaveText(demo.adlib, { timeout: 500 });
  });
});

test("questions open and close", async ({ page }) => {
  await page.goto("/");
  const first = page.locator(".faq details").first();
  await expect(first.locator("p")).toBeHidden();
  await first.locator("summary").click();
  await expect(first.locator("p")).toBeVisible();
  await first.locator("summary").press("Enter");
  await expect(first.locator("p")).toBeHidden();
});

test("each size of device sees its own screenshots, and only those load", async ({ page }) => {
  await page.goto("/");
  await page.locator(".devices").scrollIntoViewIfNeeded();
  const { width } = page.viewportSize(), touch = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  const expected = width < 700 ? "iphone" : width < 1100 || touch ? "ipad" : "wide";
  for (const kind of ["wide", "iphone", "ipad"]) await expect(page.locator(`.shots--${kind}`)).toBeVisible({ visible: kind === expected });
  const images = page.locator(`.shots--${expected} img`);
  for (let i = 0; i < await images.count(); i++) {
    await images.nth(i).scrollIntoViewIfNeeded();
    await expect.poll(() => images.nth(i).evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    // The reserved box has the picture's shape, so nothing jumps when it arrives.
    const off = await images.nth(i).evaluate((img) => Math.abs(img.width / img.height - img.naturalWidth / img.naturalHeight));
    expect(off).toBeLessThan(0.02);
  }
});

test("moving through the page shifts nothing", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium measures layout shift");
  await page.addInitScript(() => {
    window.shift = 0;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shift += e.value; })
      .observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  for (let y = 0; y < 12; y++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(150); }
  expect(await page.evaluate(() => window.shift)).toBeLessThan(0.05);
});

test("the keyboard can skip to the content and reach the controls", async ({ page, isMobile }) => {
  test.skip(isMobile, "no keyboard");
  await page.goto("/");
  await page.locator(".skip").focus();
  await expect(page.locator(".skip")).toBeInViewport();
  await page.locator('[data-layout-choice="cards"]').focus();
  await page.keyboard.press("Enter");
  await expect(stage(page, "layouts")).toHaveAttribute("data-layout", "cards");
});

test("header links reach their sections", async ({ page }) => {
  await page.goto("/");
  for (const id of ["how", "layouts", "pricing", "faq"]) {
    const link = page.locator(`.nav__links a[href="#${id}"]`);
    if (!(await link.isVisible())) continue;
    await link.click();
    // The section's top must arrive at the top of the window, not merely be somewhere in sight.
    await expect.poll(() => page.evaluate((i) => {
      const top = document.getElementById(i).getBoundingClientRect().top;
      return Math.abs(top) < 5 || (top > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2);
    }, id), { message: id }).toBe(true);
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the story still reads and links work", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await page.locator(".footer__links a").first().click();
    await expect(page).toHaveURL(/\/support\/$/);
    // A form that can't send must not look as if it can, or put the message in the address bar.
    await expect(page.locator("#contact-form [type=submit]")).toBeDisabled();
  });
});

test("a wrong address shows the not-found page", async ({ page, problems }) => {
  const response = await page.goto("/nothing-here/");
  expect(response.status()).toBe(404);
  await expect(page.locator("h1")).toBeVisible();
  await page.locator("a.btn").click();
  await expect(page).toHaveURL(/\/$/);
  problems.splice(0, problems.length, ...problems.filter((p) => !/nothing-here|status of 404|status=404/.test(p)));
});

test("privacy page can turn counting off", async ({ page }) => {
  await page.goto("/privacy/");
  const button = page.locator("[data-optout]");
  await button.click();
  await expect(button).toBeDisabled();
  await expect(button).toHaveText(await button.getAttribute("data-done"));
  expect(await page.evaluate(() => [localStorage.getItem("usage-analytics-opt-out"), window.tracked])).toEqual(["1", [["optout"]]]);
});
