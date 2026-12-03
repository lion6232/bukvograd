#!/usr/bin/env python3
"""Audit a UTF-8 word list for language/script consistency and duplicates.

This is a technical filter, not a dictionary or editorial approval system.
It never claims that a word is real, common, safe, or suitable for players.
"""
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ALPHABETS = {
    "ru": set("АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"),
    "uk": set("АБВГДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯҐ"),
    "en": set("ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
}


def normalize(raw: str) -> str:
    return unicodedata.normalize("NFC", raw.strip()).upper()


def audit(path: Path, language: str, min_len: int, max_len: int):
    alphabet = ALPHABETS[language]
    accepted: set[str] = set()
    rejected: list[dict] = []
    duplicate_count = 0

    for line_no, raw in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        value = normalize(raw)
        if not value or value.startswith("#"):
            continue
        reason = None
        if not value.isalpha():
            reason = "contains_non_letters"
        elif any(ch not in alphabet for ch in value):
            reason = "wrong_language_alphabet"
        elif not min_len <= len(value) <= max_len:
            reason = "length_out_of_range"
        elif value in accepted:
            reason = "duplicate"
            duplicate_count += 1

        if reason:
            rejected.append({"line": line_no, "value": value, "reason": reason})
        else:
            accepted.add(value)

    return sorted(accepted), rejected, duplicate_count


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--language", required=True, choices=sorted(ALPHABETS))
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path,
                        help="Cleaned candidate list; still requires human review")
    parser.add_argument("--report", required=True, type=Path)
    parser.add_argument("--min-length", type=int, default=3)
    parser.add_argument("--max-length", type=int, default=12)
    args = parser.parse_args()

    if args.min_length < 1 or args.max_length < args.min_length:
        parser.error("invalid length range")

    words, rejected, duplicates = audit(
        args.input, args.language, args.min_length, args.max_length
    )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("\n".join(words) + ("\n" if words else ""), encoding="utf-8")
    report = {
        "language": args.language,
        "input": str(args.input),
        "candidate_count": len(words),
        "rejected_count": len(rejected),
        "duplicate_count": duplicates,
        "human_review_required": True,
        "rejections": rejected,
    }
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")
    print(f"{args.language}: {len(words)} candidate(s), {len(rejected)} rejected")
    print("IMPORTANT: script/alphabet checks do not prove dictionary validity.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
