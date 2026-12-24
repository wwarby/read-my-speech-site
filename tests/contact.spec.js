// The support form, with the Worker and Turnstile faked. Nothing is ever really sent.
const { test, expect, ENDPOINT } = require("./site");

const form = (page) => page.locator("#contact-form");
const send = (page) => form(page).locator("[type=submit]");
const error = (page) => form(page).locator(".form__error");
const message = (page, key) => page.locator(`#contact-errors [data-e="${key}"]`).textContent();
const file = (name, size = 10) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.alloc(size) });

async function answer(context, reply) {
  const sent = [];
  await context.route(ENDPOINT, async (route) => {
    sent.push(route.request().postDataBuffer()?.toString("latin1") ?? "");
    if (reply === "offline") return route.abort();
    const { status = 200, body = { ok: true } } = reply ?? {};
    await route.fulfill({ status, headers: { "Access-Control-Allow-Origin": "*" }, contentType: "application/json", body: typeof body === "string" ? body : JSON.stringify(body) });
  });
  return sent;
}
async function fill(page, { name = "Sam", email = "sam@example.com", text = "Hello there" } = {}) {
  await page.goto("/support/");
  await form(page).locator('[name="name"]').fill(name);
  await form(page).locator('[name="email"]').fill(email);
  await form(page).locator('[name="message"]').fill(text);
}

test("a message is sent once, thanked, and the form can be used again", async ({ page, context }) => {
  const sent = await answer(context);
  await fill(page);
  await page.locator('.seg span').nth(1).click();
  await page.locator("#contact-files").setInputFiles(file("log.txt"));
  await send(page).dblclick();
  await expect(page.locator("#contact-sent")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(await page.evaluate(() => window.tracked)).toEqual([["support_sent", { kind: "bug" }]]);
  await page.locator("#contact-sent button").click();
  await expect(form(page).locator('[name="message"]')).toHaveValue("");
  await expect(page.locator("#file-list li")).toHaveCount(0);
  await expect(send(page)).toBeEnabled();
});

test("missing fields and a bad address are pointed out and nothing is sent", async ({ page, context }) => {
  const sent = await answer(context);
  await page.goto("/support/");
  await send(page).click();
  await expect(error(page)).toHaveText(await message(page, "required"));
  await expect(form(page).locator("[aria-invalid]")).toHaveCount(3);
  await expect(form(page).locator('[name="name"]')).toBeFocused();
  await fill(page, { email: "not-an-address" });
  await send(page).click();
  await expect(error(page)).toHaveText(await message(page, "email"));
  await form(page).locator('[name="email"]').fill("sam@example.com");
  await send(page).click();
  await expect(page.locator("#contact-sent")).toBeVisible();
  expect(sent).toHaveLength(1);
});

test("files are limited by kind, number and size, and can be removed", async ({ page }) => {
  await page.goto("/support/");
  const input = page.locator("#contact-files"), items = page.locator("#file-list li");
  await input.setInputFiles(file("virus.exe"));
  await expect(error(page)).toHaveText(await message(page, "type"));
  await input.setInputFiles([1, 2, 3, 4, 5, 6].map((n) => file(`${n}.png`)));
  await expect(error(page)).toHaveText(await message(page, "big"));
  await input.setInputFiles(file("huge.mp4", 11 * 1024 * 1024));
  await expect(error(page)).toHaveText(await message(page, "big"));
  await input.setInputFiles([file("a.PNG"), file("b.pdf")]);
  await expect(items).toHaveCount(2);
  await expect(error(page)).toBeHidden();
  await items.first().locator("button").click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("b.pdf");
});

for (const [name, reply, key] of [
  ["a rejected captcha", { status: 403, body: { ok: false, error: "captcha" } }, "captcha"],
  ["too big", { status: 413, body: { ok: false, error: "too_big" } }, "big"],
  ["too many", { status: 429, body: { ok: false, error: "rate" } }, "rate"],
  ["an invalid message", { status: 400, body: { ok: false, error: "invalid" } }, "required"],
  ["a server fault", { status: 500, body: { ok: false, error: "failed" } }, "failed"],
  ["a gateway page instead of an answer", { status: 502, body: "<html>bad gateway</html>" }, "failed"],
  ["no connection", "offline", "offline"],
]) {
  test(`${name} is explained and the message is kept`, async ({ page, context, problems }) => {
    await answer(context, reply);
    await fill(page);
    await send(page).click();
    await expect(error(page)).toHaveText(await message(page, key));
    await expect(form(page).locator('[name="message"]')).toHaveValue("Hello there");
    await expect(send(page)).toBeEnabled();
    problems.length = 0; // the browser logs the failed request itself
  });
}

test.describe("when the spam check fails", () => {
  test.use({ turnstileMode: "error" });
  test("it says so and lets you try again", async ({ page, context }) => {
    const sent = await answer(context);
    await fill(page);
    await send(page).click();
    await expect(error(page)).toHaveText(await message(page, "captcha"));
    await expect(send(page)).toBeEnabled();
    expect(sent).toHaveLength(0);
  });
});

test.describe("when the spam check never answers", () => {
  test.use({ turnstileMode: "silent" });
  test("the button comes back", async ({ page }) => {
    await page.clock.install();
    await fill(page);
    await send(page).click();
    await expect(send(page)).toBeDisabled();
    await page.clock.runFor(61_000);
    await expect(error(page)).toHaveText(await message(page, "captcha"));
    await expect(send(page)).toBeEnabled();
  });
});

test("when the spam check can't load it says so, then works once it can", async ({ page, context, problems }) => {
  await answer(context);
  let blocked = true;
  await context.route("https://challenges.cloudflare.com/**", (route) => (blocked ? route.abort() : route.fallback()));
  await fill(page);
  await send(page).click();
  await expect(error(page)).toHaveText(await message(page, "captcha"));
  blocked = false;
  await send(page).click();
  await expect(page.locator("#contact-sent")).toBeVisible();
  problems.length = 0;
});
