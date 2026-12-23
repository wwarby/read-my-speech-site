#!/usr/bin/env python3
"""Every language file has English's keys, list lengths, placeholders and <em>/<strong> tags."""
import pathlib, re, sys, yaml

root = pathlib.Path(__file__).resolve().parent.parent / "_data" / "i18n"
def flat(value, prefix=""):
    if isinstance(value, dict):
        for k, v in value.items():
            yield from flat(v, f"{prefix}.{k}")
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from flat(v, f"{prefix}[{i}]")
    else:
        yield prefix, str(value)
marks = lambda s: sorted(re.findall(r"\{\w+\}|</?(?:em|strong)>", s))
english = dict(flat(yaml.safe_load((root / "en.yml").read_text())))
bad = 0
for path in sorted(root.glob("*.yml")):
    other = dict(flat(yaml.safe_load(path.read_text())))
    # The demonstration speech is translated by the breath, so its line count may differ.
    keys = lambda d: {k for k in d if not k.startswith(".demo.speech")}
    for k in sorted(keys(english) ^ keys(other)):
        bad += 1; print(path.name, "missing or extra", k)
    for k in keys(english) & keys(other):
        if marks(english[k]) != marks(other[k]) and k != ".meta.locale":
            bad += 1; print(path.name, "placeholders differ", k)
print("ok" if not bad else f"{bad} problems")
sys.exit(1 if bad else 0)
