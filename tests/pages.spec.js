// Every page in every language: loads cleanly, nothing runs off the side, nothing is left unfinished.
const { test, expect, languages, PAGES } = require("./site");

for (const language of languages) {
  test(`${language.code}: all pages load cleanly and fit the screen`, async ({ page }) => {
    test.slow();
    for (const path of PAGES) {
      // A saved choice keeps language detection from moving us.
      await page.addInitScript((code) => { try { localStorage.setItem("lang", code); } catch {} }, language.code);
      const response = await page.goto(language.base + path);
      expect(response.status()).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      for (const width of [320, page.viewportSize().width]) {
        await page.setViewportSize({ width, height: page.viewportSize().height });
        const wide = await page.evaluate(() => {
          const limit = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth > limit) return "page scrolls sideways";
          const out = [...document.querySelectorAll("h1, h2, h3, p, li, .btn, .soon, .moment, .choice, summary, label")].find((el) => {
            const box = el.getBoundingClientRect();
            return box.width && !el.closest(".honeypot, .stage, [hidden]") && (box.left < -1 || box.right > limit + 1);
          });
          return out ? `off screen: ${out.tagName} ${out.textContent.trim().slice(0, 40)}` : "";
        });
        expect(wide, `${language.base + path} at ${width}px`).toBe("");
      }
    }
  });
}
