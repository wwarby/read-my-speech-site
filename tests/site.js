// What the specs share. `test` blocks every third party, fakes the ones the site talks to, and fails any
// test whose page threw, logged an error or asked for a missing file.
const fs = require("node:fs"), path = require("node:path");
const base = require("@playwright/test");

const root = path.join(__dirname, "..");
const languages = [...fs.readFileSync(path.join(root, "_data/languages.yml"), "utf8")
  .matchAll(/\{ code: ([\w-]+), hreflang: ([\w-]+),.*?slug: "([\w-]*)".*?dir: (\w+), enabled: true \}/g)]
  .map(([, code, hreflang, slug, dir]) => ({ code, hreflang, slug, dir, base: slug ? `/${slug}` : "" }));
const PAGES = ["/", "/support/", "/privacy/", "/terms/"];
const ENDPOINT = "https://read-my-speech-api.wwarby.com/contact";

const ANALYTICS = "window.tracked=[];window.usage={track:(n,d)=>tracked.push([n,d]),optOut:()=>tracked.push(['optout'])};";
// mode: ok sends a token, error calls error-callback, silent never answers.
const turnstile = (mode) => `(()=>{let o;window.turnstile={render:(_,x)=>{o=x;return 'w'},reset(){},execute(){
  ${mode === "silent" ? "" : mode === "error" ? "setTimeout(()=>o['error-callback'](),10)" : "setTimeout(()=>o.callback('token'),10)"}}};
  window.onTurnstileReady();})();`;

const test = base.test.extend({
  turnstileMode: ["ok", { option: true }],
  problems: [async ({ context, baseURL, turnstileMode }, use) => {
    const own = new URL(baseURL).host, problems = [];
    await context.route((url) => url.host !== own, (route) => route.abort());
    await context.route("https://i.wwarby.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: ANALYTICS }));
    await context.route("https://challenges.cloudflare.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: turnstile(turnstileMode) }));
    context.on("page", (page) => watch(page));
    function watch(page) {
      page.on("pageerror", (error) => problems.push(`${page.url()} threw ${error.message}`));
      page.on("console", (message) => { // Firefox logs a font whose download was cut off by leaving the page.
        if (message.type() === "error" && !/downloadable font: .*status=2152398850/.test(message.text())) problems.push(`${page.url()} logged ${message.text()}`); });
      page.on("response", (response) => {
        if (response.status() >= 400 && new URL(response.url()).host === own) problems.push(`${response.status()} ${response.url()}`);
      });
    }
    await use(problems);
    base.expect(problems, "page errors").toEqual([]);
  }, { auto: true }],
});

module.exports = { test, expect: base.expect, languages, PAGES, ENDPOINT, root };
