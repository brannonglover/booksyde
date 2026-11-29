"""Check the App Store text in metadata.md against App Store Connect's limits."""
import os, re

LIMITS = {"Promotional text": 170, "Description": 4000, "Keywords": 100}
text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "metadata.md"), encoding="utf-8").read()
ok = True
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
