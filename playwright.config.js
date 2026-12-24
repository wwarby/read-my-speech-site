// Tests run against the built site (_site), or a deployed one with BASE_URL.
// First time on a machine: npm install && npx playwright install
const fs = require("node:fs");
const { defineConfig, devices } = require("@playwright/test");

// Cloud sessions ship one Chromium build and no others.
const chrome = fs.existsSync("/opt/pw-browsers/chromium") ? { executablePath: "/opt/pw-browsers/chromium" } : {};
const on = (name, device, extra = {}) => ({
  name,
  testIgnore: /build\.spec/,
  use: { ...devices[device], ...extra, ...(devices[device].defaultBrowserType === "chromium" ? { launchOptions: chrome } : {}) },
});

module.exports = defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: true,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL || "http://127.0.0.1:4173", locale: "en-GB" },
  webServer: process.env.BASE_URL ? undefined : { command: "node tests/server.js", url: "http://127.0.0.1:4173", reuseExistingServer: false },
  projects: [
    { name: "static", testMatch: /build\.spec/ },
    on("chromium", "Desktop Chrome"),
    // Firefox is slow to start: many at once time out.
    { ...on("firefox", "Desktop Firefox"), workers: 2, timeout: 90_000 },
    on("webkit", "Desktop Safari"),
    on("android", "Pixel 7"),
    on("iphone", "iPhone 15"),
    on("ipad", "iPad (gen 7)"),
  ],
});
