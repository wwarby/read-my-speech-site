# Read My Speech website

https://read-my-speech.wwarby.com, plain Jekyll on GitHub Pages from `main`.

- Text: `_data/i18n/<code>.yml`; languages: `_data/languages.yml`, then `scripts/pages.py`; check with `scripts/check-i18n.py`.
- On release: set `store.live`, `store.url` and `store.app_id` in `_config.yml`. App screenshots: `screens` (desktop) and `screens_handheld` (iPhone, iPad) there, files in `assets/img/screens/`.
- Favicons and social card: `node scripts/favicons.js`.
- The contact form posts to the support Worker in the app repository (`Cloud/support`).
