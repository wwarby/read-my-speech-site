# Read My Speech website

https://read-my-speech.wwarby.com, plain Jekyll on GitHub Pages from `main`.

- Text: `_data/i18n/<code>.yml`; languages: `_data/languages.yml`, then `scripts/pages.py`; check with `scripts/check-i18n.py`.
- On release: set `store.live`, `store.url` and `store.app_id` in `_config.yml`. App screenshots: `screens` (desktop) and `screens_handheld` (iPhone, iPad) there, files in `assets/img/screens/`.
- Favicons and social card: `node scripts/favicons.js`.
- The contact form posts to the support Worker in the app repository (`Cloud/support`).
- The stylesheet is `_includes/site.css`, inlined into every page.
- Tests: `npm install`, then `npm test` (first time on a machine `npx playwright install`; `npm run test:chromium` where only Chromium exists). `npm run test:live` runs the browser tests against the live site. Run them before pushing: a push to `main` publishes.
