#!/usr/bin/env python3
"""Give the site the app's own words for its layouts, statuses and choices, from the app's translations.

    python3 scripts/app-terms.py <folder of <code>.json, each {"ui": {English: translation}}>
"""
import json, pathlib, sys, yaml

root = pathlib.Path(__file__).resolve().parent.parent / "_data" / "i18n"
TERMS = {
    "layouts.phrases": "Phrases", "layouts.phrases_text": "A line for each breath",
    "layouts.thought": "One thought", "layouts.thought_text": "Only what you’re saying now",
    "layouts.cards": "Cards", "layouts.cards_text": "Turns itself, one idea at a time",
    "layouts.page": "Full page", "layouts.page_text": "Ordinary paragraphs",
    "demo.mic_listening": "Still listening", "demo.mic_pace": "Keeping your pace", "demo.mic_off": "Listening for you",
    "sources.copied": "I’ve copied it", "sources.file": "In a file", "sources.email": "In an email or message",
    "sources.paper": "On paper", "sources.photo": "In a photo", "sources.write": "Not written down yet",
    "check.items.0.name": "Microphone", "check.items.1.name": "Your speech", "check.items.2.name": "Battery",
    "check.items.2.line": "Enough to see you through.", "check.items.3.name": "One for you",
    "check.items.3.line": "Turn on Silent Mode and Do Not Disturb.",
}
source = pathlib.Path(sys.argv[1])
for path in sorted(root.glob("*.yml")):
    app = source / f"{path.stem}.json"
    if path.stem == "en" or not app.exists():
        continue
    ui = json.loads(app.read_text())["ui"]
    data = yaml.safe_load(path.read_text())
    for key, english in TERMS.items():
        word = ui.get(english)
        if not word or "%" in word:
            continue
        node, *rest = data, *key.split(".")
        for part in rest[:-1]:
            node = node[int(part) if part.isdigit() else part]
        node[rest[-1]] = word
    path.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=10000))
