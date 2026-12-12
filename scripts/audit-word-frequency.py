import re, json, sys
from pathlib import Path
from wordfreq import zipf_frequency

html = Path("index.html").read_text(encoding="utf-8")
m = re.search(r"const WORD_BANK=\\{([\\s\\S]*?)\\n\\};", html)
if not m:
    raise SystemExit("WORD_BANK whitelist not found")
thresholds = {"ru": 2.0, "uk": 1.7}
failed = 0
for lang, threshold in thresholds.items():
    item = re.search(r"(?:^|\\n)" + lang + r':("(?:\\\\.|[^"\\\\])*")\\.split\\(" "\\)', m.group(1))
    if not item:
        raise SystemExit("Missing " + lang + " whitelist")
    words = json.loads(item.group(1)).split()
    rare = [(word, zipf_frequency(word.lower(), lang)) for word in words]
    rare = [(word, score) for word, score in rare if score < threshold]
    if rare:
        failed += len(rare)
        print(f"{lang}: below common-use threshold {threshold}: " + ", ".join(f"{w} ({s:.2f})" for w, s in rare))
    else:
        print(f"{lang}: {len(words)} words pass common-use threshold {threshold}")
if failed:
    raise SystemExit(f"{failed} words failed the frequency gate")
print("Common-use frequency audit passed.")
