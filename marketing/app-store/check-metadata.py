"""Check the App Store text in metadata.md and review-notes.md against App Store Connect's limits."""
import os, re

HERE = os.path.dirname(os.path.abspath(__file__))
LIMITS = {"Promotional text": 170, "What's New": 4000, "Description": 4000, "Keywords": 100}
text = open(os.path.join(HERE, "metadata.md"), encoding="utf-8").read()
ok = True

# App Review notes: the block between the first two "---" rules of review-notes.md.
notes = open(os.path.join(HERE, "review-notes.md"), encoding="utf-8").read().split("\n---\n")[1].strip()
ok &= len(notes) <= 4000
print(f"App Review notes: {len(notes)}/4000 {'OK' if len(notes) <= 4000 else 'TOO LONG'}")
for name, limit in LIMITS.items():
    section = re.search(rf"## {name}.*?```\n(.*?)\n```", text, re.S)
    body = section.group(1)
    # Keywords count in bytes; the others in characters.
    n = len(body.encode("utf-8")) if name == "Keywords" else len(body)
    flag = "OK" if n <= limit else "TOO LONG"
    ok &= n <= limit
    print(f"{name}: {n}/{limit} {flag}")
    if name == "Keywords" and re.search(r"\s,|,\s", body):
        print("  keywords have spaces around commas (they waste characters)")
raise SystemExit(0 if ok else 1)
