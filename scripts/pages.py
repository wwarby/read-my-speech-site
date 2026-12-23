#!/usr/bin/env python3
"""Make each enabled language's page stubs (<slug>/index.html, support, privacy, terms) from _data/languages.yml."""
import pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
rows = re.findall(r'\{ code: ([\w-]+),.*?slug: "?([\w-]*)"?,.*?enabled: (true|false) \}', (root / "_data/languages.yml").read_text())
pages = [("", "home", "home"), ("support/", "page", "support"), ("privacy/", "page", "privacy"), ("terms/", "page", "terms")]
for code, slug, enabled in rows:
    if not slug or enabled != "true":
        continue
    for suffix, layout, key in pages:
        target = root / slug / suffix / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(f'---\nlayout: {layout}\nlang: "{code}"\nkey: {key}\npath_suffix: "{suffix}"\n---\n')
print(sum(1 for _, s, e in rows if s and e == "true"), "languages")
