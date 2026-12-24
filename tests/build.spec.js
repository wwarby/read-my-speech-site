// @build: facts about every built file. No browser.
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");
const { test, expect } = require("@playwright/test");
const { languages, PAGES, root } = require("./site");

const site = path.join(root, "_site"), ORIGIN = "https://read-my-speech.wwarby.com";
const read = (file) => fs.readFileSync(path.join(site, file), "utf8");
const fileFor = (url) => path.join(site, url.endsWith("/") ? `${url}index.html` : url);
const pages = languages.flatMap((l) => PAGES.map((p) => ({ language: l, page: p, url: l.base + p })));
const attr = (html, pattern) => [...html.matchAll(pattern)].map((m) => m[1]);
const meta = (html, name) => html.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1];
const titleOf = (html) => html.match(/<title>([^<]*)<\/title>/)[1];
// Search results cut by width: a CJK character takes about two Latin ones.
const width = (s) => [...s].reduce((n, c) => n + (/[\u2E80-\u9FFF\uAC00-\uD7AF\uFF00-\uFF60]/.test(c) ? 2 : 1), 0);

test.describe("@build", () => {
  test("every page has its head in order", () => {
    const problems = [];
    for (const { language, page, url } of pages) {
      const html = read(path.join(url, "index.html")), bad = (what) => problems.push(`${url} ${what}`);
      if (!html.includes(`<html lang="${language.hreflang}" dir="${language.dir}">`)) bad("lang or dir");
      if ((html.match(/<h1[ >]/g) || []).length !== 1) bad("needs exactly one h1");
      if (!html.includes(`<link rel="canonical" href="${ORIGIN}${url}">`)) bad("canonical");
      for (const other of languages) if (!html.includes(`hreflang="${other.hreflang}" href="${ORIGIN}${other.base}${page}"`)) bad(`no hreflang ${other.hreflang}`);
      if (!html.includes(`hreflang="x-default" href="${ORIGIN}${page}"`)) bad("x-default");
      for (const key of ["description", "og:title", "og:description", "og:image", "og:url", "og:locale", "twitter:card"]) if (!meta(html, key)) bad(`no ${key}`);
      if (meta(html, "og:url") !== ORIGIN + url) bad("og:url");
      const left = html.match(/\{(app|price|words|developer|year|date|languages)\}|Liquid (error|warning)/);
      if (left) bad(`left in the page: ${left[0]}`);
    }
    expect(problems).toEqual([]);
  });

  test("titles and descriptions are unique and fit a search result", () => {
    const titles = new Map(), problems = [];
    for (const { url, page, language } of pages) {
      const html = read(path.join(url, "index.html")), title = titleOf(html), description = meta(html, "description");
      // Privacy and terms titles can match between two variants of one language.
      const key = `${language.code.split("-")[0]} ${title}`;
      if (titles.has(key) && titles.get(key).split("/").pop() !== url.split("/").pop()) problems.push(`${url} title also on ${titles.get(key)}`);
      titles.set(key, url);
      if (width(title) > 65) problems.push(`${url} title is ${width(title)} wide: ${title}`);
      if (width(description) < (page === "/terms/" ? 30 : 50) || width(description) > (page === "/" ? 165 : 170)) problems.push(`${url} description is ${width(description)} wide`);
    }
    expect(problems).toEqual([]);
  });

  test("structured data parses and matches the page", () => {
    for (const { url, page } of pages) {
      const html = read(path.join(url, "index.html"));
      const blocks = attr(html, /<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/g).map((s) => JSON.parse(s));
      const types = blocks.flatMap((b) => (b["@graph"] ? b["@graph"] : [b])).map((b) => b["@type"]);
      expect(types, url).toEqual(expect.arrayContaining(page === "/" ? ["WebSite", "SoftwareApplication", "FAQPage"] : ["BreadcrumbList"]));
    }
  });

  test("every local link, file and anchor exists", () => {
    const problems = [];
    for (const { url } of [...pages, { url: "/404.html" }]) {
      const html = read(url.endsWith("/") ? path.join(url, "index.html") : url);
      const ids = new Set(attr(html, /\sid="([^"]+)"/g));
      const refs = [...attr(html, /\s(?:href|src)="([^"]+)"/g), ...attr(html, /<option value="([^"]+)"/g),
        ...attr(html, /srcset="([^"]+)"/g).flatMap((s) => s.split(",").map((p) => p.trim().split(" ")[0]))];
      for (const ref of refs) {
        if (ref.startsWith("#")) { if (!ids.has(ref.slice(1))) problems.push(`${url} no anchor ${ref}`); continue; }
        if (!ref.startsWith("/")) continue;
        if (!fs.existsSync(fileFor(ref.split(/[?#]/)[0]))) problems.push(`${url} missing ${ref}`);
      }
    }
    for (const ref of attr(read("index.html"), /url\(([^)#"']+)\)/g)) if (!fs.existsSync(fileFor(ref))) problems.push(`css missing ${ref}`);
    expect([...new Set(problems)]).toEqual([]);
  });

  test("sitemap lists every page once, and robots points to it", () => {
    const listed = attr(read("sitemap.xml"), /<loc>([^<]+)<\/loc>/g);
    expect(listed.sort()).toEqual(pages.map((p) => ORIGIN + p.url).sort());
    expect(read("robots.txt")).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    expect(read("404.html")).toContain('content="noindex"');
  });

  test("text files match English and the language list is up to date", () => {
    execFileSync("python3", ["scripts/check-i18n.py"], { cwd: root });
    const committed = fs.readFileSync(path.join(root, "_data/speech_languages.yml"), "utf8").trim().split("\n");
    expect(committed.length).toBe(languages.length);
    // Names come from the running Node's language data, so compare the one the team reads.
    const { expected } = require("../scripts/speech-languages.js");
    expect(committed[0]).toBe(expected[0]);
    for (const { base, code } of languages) {
      const line = committed.find((l) => l.startsWith(`"${code}":`));
      expect(read(path.join(base, "index.html")), code).toContain(JSON.parse(line.slice(line.indexOf(":") + 2)));
    }
  });

  test("nothing public names the assistant that wrote it", () => {
    const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => /\.(html|md|js|json|yml|css|py|txt|svg|xml)$/.test(f) && fs.existsSync(path.join(root, f)));
    const words = new RegExp(["cla" + "ude", "anthro" + "pic"].join("|"), "i");
    expect(tracked.filter((f) => words.test(fs.readFileSync(path.join(root, f), "utf8")))).toEqual([]);
  });
});
