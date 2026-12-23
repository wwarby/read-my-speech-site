// Favicons and the social card from assets/img/icon.svg: node scripts/favicons.js (needs Playwright's Chromium and Python's Pillow).
const { chromium } = require("playwright");
const fs = require("fs");
const { execFileSync } = require("child_process");
const icon = fs.readFileSync("assets/img/icon.svg", "utf8");
// Rounded tile with transparent corners (Safari); the touch icon stays square.
const rounded = icon.replace(/(<rect width="1024" height="1024") rx="0"/, '$1 rx="228"');
fs.writeFileSync("assets/img/favicon.svg", rounded);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const shot = async (svg, size, out) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0">${svg.replace('width="1024" height="1024" viewBox', `width="${size}" height="${size}" viewBox`)}</body>`);
    await page.screenshot({ path: out, omitBackground: true });
  };
  await shot(icon, 180, "apple-touch-icon.png");
  await shot(rounded, 96, "assets/img/favicon-96.png");
  await shot(rounded, 256, "assets/img/favicon-256.png");
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto("file://" + process.cwd() + "/scripts/og.html");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "assets/img/og.png" });
  await browser.close();
  execFileSync("python3", ["-c", "from PIL import Image; Image.open('assets/img/favicon-256.png').save('favicon.ico', sizes=[(16,16),(32,32),(48,48)])"]);
  fs.unlinkSync("assets/img/favicon-256.png");
})();
